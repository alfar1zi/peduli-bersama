import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";

export async function GET() {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  return NextResponse.json({
    user: {
      id: context.user.id,
      displayName: context.user.displayName,
      locale: context.user.locale,
    },
    communities: context.memberships.map((membership) => ({
      id: membership.communityId,
      role: membership.role,
      status: membership.status,
    })),
  });
}
