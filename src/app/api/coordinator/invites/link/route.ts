import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api";
import { requireCoordinator } from "@/lib/auth/guards";
import { allow } from "@/lib/auth/rate-limit";
import { hashSessionToken, newSessionToken } from "@/lib/auth/crypto";
import { getDb } from "@/lib/db";
import { invites } from "@/lib/db/schema";

const schema = z.object({ communityId: z.uuid() });
const TTL_MS = 15 * 60 * 1000;

/**
 * One-time invite link.
 *
 * Only the hash is stored. The plaintext token is returned once, immediately,
 * because nobody can reconstruct it later.
 */
export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
    const context = await requireCoordinator(parsed.data.communityId);

    if (!allow(`invite-link:${context.user.id}`, 10, 15 * 60 * 1000)) {
      return NextResponse.json({ error: "TOO_MANY_ATTEMPTS" }, { status: 429 });
    }
    const token = newSessionToken();
    await getDb().insert(invites).values({
      communityId: parsed.data.communityId,
      createdBy: context.user.id,
      codeHash: hashSessionToken(token),
      expiresAt: new Date(Date.now() + TTL_MS),
    });

    // Never build a token-bearing URL from a client-supplied header.
    const origin = process.env.APP_BASE_URL?.replace(/\/$/, "") ?? new URL(request.url).origin;
    return NextResponse.json({
      url: `${origin}/masuk/undangan?token=${token}`,
      expiresAt: new Date(Date.now() + TTL_MS).toISOString(),
    }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
