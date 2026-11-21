import { NextResponse } from "next/server";
import { auth } from "@/auth";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  return NextResponse.json({
    user: {
      id: session.user.id,
      displayName: session.user.name,
      locale: session.user.locale,
    },
  });
}
