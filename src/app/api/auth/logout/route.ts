import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/auth/csrf";
import { hashSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { sessions } from "@/lib/db/schema";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "BAD_ORIGIN" }, { status: 403 });
  }
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await getDb().delete(sessions).where(eq(sessions.tokenHash, hashSessionToken(token)));
    jar.delete(SESSION_COOKIE);
  }
  return NextResponse.json({ ok: true });
}
