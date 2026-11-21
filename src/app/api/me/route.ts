import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/guards";
import { handleApiError } from "@/lib/api";

export async function GET() {
  try {
    const context = await requireUser();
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
  } catch (error) {
    return handleApiError(error);
  }
}
