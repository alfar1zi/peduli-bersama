import { NextResponse } from "next/server";
import { decideApplication, type Decision } from "@/lib/domain/coordinatorApplication";

/**
 * Approve or reject a coordinator application.
 *
 * Guarded like the job runner: a shared secret, not a session, because the
 * approver may be acting before they have an app account. The session path for
 * an existing coordinator uses a separate proxy route that shares the same
 * decision helper.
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
}
