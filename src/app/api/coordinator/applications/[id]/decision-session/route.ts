import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { requireUser } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { memberships } from "@/lib/db/schema";
import { decideApplication, type Decision } from "@/lib/domain/coordinatorApplication";
import { assertSameOrigin } from "@/lib/security/origin";

/**
 * Session-guarded decision proxy for an active coordinator.
 *
 * The job route keeps the shared-secret guard for the runner. A coordinator in
 * the app cannot hold that secret, so this route checks the session and any
 * ACTIVE coordinator membership before calling the same atomic helper.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    if (!assertSameOrigin(request)) {
      return NextResponse.json({ error: "BAD_ORIGIN" }, { status: 403 });
    }
    const { user } = await requireUser();
    const [active] = await getDb()
      .select({ id: memberships.id })
      .from(memberships)
      .where(
        and(
          eq(memberships.userId, user.id),
          eq(memberships.role, "COORDINATOR"),
          eq(memberships.status, "ACTIVE"),
        ),
      )
      .limit(1);
    if (!active) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

    const { id } = await params;
    const body = (await request.json().catch(() => null)) as { decision?: string } | null;
    if (body?.decision !== "APPROVE" && body?.decision !== "REJECT") {
      return NextResponse.json({ error: "DECISION_REQUIRED" }, { status: 400 });
    }

    const result = await decideApplication(id, body.decision as Decision);
    if (!result.ok) {
      if (result.error === "NOT_FOUND") return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
      return NextResponse.json({ error: "ALREADY_DECIDED", status: result.statusValue }, { status: 409 });
    }
    return NextResponse.json({
      status: result.status,
      ...(result.communityId ? { communityId: result.communityId } : {}),
      ...(result.userId ? { userId: result.userId } : {}),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
