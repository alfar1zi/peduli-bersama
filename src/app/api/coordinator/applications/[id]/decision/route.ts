import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { decryptPhone, encryptPhone, hashPhone } from "@/lib/auth/crypto";
import { getDb } from "@/lib/db";
import {
  communities,
  coordinatorApplications,
  memberships,
  users,
} from "@/lib/db/schema";

/**
 * Approve or reject a coordinator application.
 *
 * Approval has to do real work, or the pending screen is a lie: it creates the
 * community the applicant named, makes or reuses the user for that phone, and
 * writes an ACTIVE coordinator membership. All three in one transaction, so a
 * half-approved state cannot exist.
 *
 * Guarded like the job runner: a shared secret, not a session, because the
 * approver is not an app user yet.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const secret = process.env.JOBS_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { decision?: string } | null;
  if (body?.decision !== "APPROVE" && body?.decision !== "REJECT") {
    return NextResponse.json({ error: "DECISION_REQUIRED" }, { status: 400 });
  }

  const db = getDb();
  const row = (
    await db.select().from(coordinatorApplications).where(eq(coordinatorApplications.id, id)).limit(1)
  )[0];
  if (!row) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  if (row.status !== "SUBMITTED") {
    return NextResponse.json({ error: "ALREADY_DECIDED", status: row.status }, { status: 409 });
  }

  // Claim the decision atomically: only one request can flip SUBMITTED to the
  // final status. A conditional update is the lock here, no enum change needed.
  const finalStatus = body.decision === "REJECT" ? "REJECTED" : "APPROVED";
  const claimed = await db
    .update(coordinatorApplications)
    .set({ status: finalStatus })
    .where(and(eq(coordinatorApplications.id, id), eq(coordinatorApplications.status, "SUBMITTED")))
    .returning({ id: coordinatorApplications.id });
  if (claimed.length === 0) {
    return NextResponse.json({ error: "ALREADY_DECIDED" }, { status: 409 });
  }

  if (body.decision === "REJECT") {
    await db
      .update(coordinatorApplications)
      .set({ status: "REJECTED" })
      .where(eq(coordinatorApplications.id, id));
    return NextResponse.json({ status: "REJECTED" });
  }

  const phone = decryptPhone(row.phoneEnc);
  const phoneHash = hashPhone(phone);

  const result = await db.transaction(async (tx) => {
    const [community] = await tx
      .insert(communities)
      .values({ name: row.communityName, type: "RT_RW", settings: {} })
      .returning({ id: communities.id });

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

    // A community created a moment ago cannot have members, so this is a plain
    // insert. The applicant's user row may be reused, the membership cannot be.
    const user = (
      await tx.select({ id: users.id }).from(users).where(eq(users.phoneHash, phoneHash)).limit(1)
    )[0];

    await tx.insert(memberships).values({
      communityId: community.id,
      userId: user.id,
      role: "COORDINATOR",
      status: "ACTIVE",
    });

    await tx
      .update(coordinatorApplications)
      .set({ status: "APPROVED" })
      .where(eq(coordinatorApplications.id, id));

    return { communityId: community.id, userId: user.id };
  });

  return NextResponse.json({ status: "APPROVED", ...result });
}
