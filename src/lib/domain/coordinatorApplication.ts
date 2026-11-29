import { and, eq } from "drizzle-orm";
import { decryptPhone, encryptPhone, hashPhone } from "@/lib/auth/crypto";
import { getDb } from "@/lib/db";
import {
  communities,
  coordinatorApplications,
  memberships,
  users,
} from "@/lib/db/schema";


export type Decision = "APPROVE" | "REJECT";
export type DecisionResult =
  | { ok: false; error: "NOT_FOUND"; status: 404 }
  | { ok: false; error: "ALREADY_DECIDED"; status: 409; statusValue: string }
  | { ok: true; status: "APPROVED" | "REJECTED"; communityId?: string; userId?: string };


/**
 * Decide one coordinator application atomically.
 *
 * Approval has to do real work, or the pending screen is a lie: it creates the
 * community the applicant named, makes or reuses the user for that phone, and
 * writes an ACTIVE coordinator membership. The status claim and all side
 * effects share one transaction, so a half-approved state cannot exist.
 *
 * Both the job-secret route and the session-guarded proxy call this helper so
 * there is one implementation of the state change.
 */
export async function decideApplication(id: string, decision: Decision): Promise<DecisionResult> {
  const db = getDb();
  const row = (
    await db.select().from(coordinatorApplications).where(eq(coordinatorApplications.id, id)).limit(1)
  )[0];
  if (!row) return { ok: false, error: "NOT_FOUND", status: 404 };
  if (row.status !== "SUBMITTED") {
    return { ok: false, error: "ALREADY_DECIDED", status: 409, statusValue: row.status };
  }

  const finalStatus = decision === "REJECT" ? "REJECTED" : "APPROVED";
  const phone = decision === "REJECT" ? null : decryptPhone(row.phoneEnc);
  const phoneHash = phone ? hashPhone(phone) : null;

  const result = await db.transaction(async (tx) => {
    // Claim the decision atomically: only one request can flip SUBMITTED to
    // the final status. A conditional update is the lock here, no enum change.
    const claimed = await tx
      .update(coordinatorApplications)
      .set({ status: finalStatus })
      .where(and(eq(coordinatorApplications.id, id), eq(coordinatorApplications.status, "SUBMITTED")))
      .returning({ id: coordinatorApplications.id });
    if (claimed.length === 0) return null;

    if (!phone || !phoneHash) return { status: "REJECTED" as const };

    // Reuse a community that already carries this name. Applicants name the
    // community before one exists, but an RT can already be in the system from
    // earlier residents. A fresh insert here would split one RT into two
    // communities and hide their requests from the new coordinator.
    let community = (
      await tx.select({ id: communities.id })
        .from(communities)
        .where(eq(communities.name, row.communityName))
        .limit(1)
    )[0];
    if (!community) {
      community = (
        await tx.insert(communities)
          .values({ name: row.communityName, type: "RT_RW", settings: {} })
          .returning({ id: communities.id })
      )[0];
    }

    // The applicant may already exist: they could have signed in as a resident
    // first. Reuse the row rather than violating the unique phone index.
    const existing = await tx.select().from(users).where(eq(users.phoneHash, phoneHash)).limit(1);
    if (!existing[0]) {
      await tx.insert(users).values({
        phoneEnc: encryptPhone(phone),
        phoneHash,
        displayName: row.fullName,
        position: row.position,
      });
    } else if (!existing[0].position) {
      // A resident who signs up later keeps their row; record the role they
      // were approved for so the dashboard can greet them by it.
      await tx.update(users).set({ position: row.position }).where(eq(users.id, existing[0].id));
    }

    const user = (
      await tx.select({ id: users.id }).from(users).where(eq(users.phoneHash, phoneHash)).limit(1)
    )[0];

    // The (community, user) pair is unique. A resident promoted to coordinator
    // already has a row here, so update it instead of inserting a second one.
    const membership = (
      await tx.select({ id: memberships.id })
        .from(memberships)
        .where(and(eq(memberships.communityId, community.id), eq(memberships.userId, user.id)))
        .limit(1)
    )[0];
    if (membership) {
      await tx.update(memberships)
        .set({ role: "COORDINATOR", status: "ACTIVE" })
        .where(eq(memberships.id, membership.id));
    } else {
      await tx.insert(memberships).values({
        communityId: community.id,
        userId: user.id,
        role: "COORDINATOR",
        status: "ACTIVE",
      });
    }

    return { status: "APPROVED" as const, communityId: community.id, userId: user.id };
  });

  if (!result) return { ok: false, error: "ALREADY_DECIDED", status: 409, statusValue: "SUBMITTED" };
  return { ok: true, ...result };
}
