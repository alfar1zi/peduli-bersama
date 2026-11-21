import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api";
import { hashPhone, normalizePhone } from "@/lib/auth/crypto";
import { requireCoordinator } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { invites } from "@/lib/db/schema";

const schema = z.object({
  communityId: z.uuid(),
  phone: z.string().min(8).max(20),
});

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
    const context = await requireCoordinator(parsed.data.communityId);

    const phoneHash = hashPhone(normalizePhone(parsed.data.phone));
    await getDb().insert(invites).values({
      communityId: parsed.data.communityId,
      phoneHash,
      createdBy: context.user.id,
      expiresAt: new Date(Date.now() + 30 * 86_400_000),
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
