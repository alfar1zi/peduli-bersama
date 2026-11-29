import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api";
import { requireMember, requireUser } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { offerPhotos, offers } from "@/lib/db/schema";
import { assertSameOrigin } from "@/lib/security/origin";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED: Record<string, true> = { "image/jpeg": true, "image/png": true };
const STORE = path.join(process.cwd(), "local-data", "offer-photos");

const fields = z.object({
  communityId: z.uuid(),
  summary: z.string().min(1).max(200),
  quantityText: z.string().min(1).max(80),
  availableUntil: z.iso.datetime().refine((value) => new Date(value).getTime() > Date.now(), "EXPIRED"),
  dropOffNote: z.string().max(200).optional(),
});

/**
 * Create an offer, optionally with one photo of the food itself.
 *
 * The JSON contract stays intact: a client that posts JSON still works. When a
 * photo arrives, the bytes go to a private directory and the row keeps only the
 * description. The image is re-encoded without EXIF so a phone's GPS cannot
 * travel with a public picture of a rice bag.
 */
export async function POST(request: Request) {
  try {
    if (!assertSameOrigin(request)) return NextResponse.json({ error: "BAD_ORIGIN" }, { status: 403 });

    const contentType = request.headers.get("content-type") ?? "";
    let rawFields: Record<string, unknown>;
    let image: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      rawFields = Object.fromEntries(form.entries());
      const candidate = form.get("photo");
      if (candidate instanceof File && candidate.size > 0) image = candidate;
    } else {
      rawFields = (await request.json().catch(() => null)) as Record<string, unknown>;
    }

    const parsed = fields.safeParse(rawFields);
    if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
    if (image) {
      if (!ACCEPTED[image.type]) return NextResponse.json({ error: "INVALID_FILE_TYPE" }, { status: 400 });
      if (image.size > MAX_BYTES) return NextResponse.json({ error: "FILE_TOO_LARGE" }, { status: 400 });
    }

    const context = await requireMember(parsed.data.communityId);
    const db = getDb();

    let photoBytes: Buffer | null = null;
    let mimeType = "image/jpeg";
    if (image) {
      const input = Buffer.from(await image.arrayBuffer());
      let metadata;
      try {
        metadata = await sharp(input).metadata();
      } catch {
        return NextResponse.json({ error: "INVALID_FILE_CONTENT" }, { status: 400 });
      }
      if (metadata.format !== (image.type === "image/png" ? "png" : "jpeg")) {
        return NextResponse.json({ error: "INVALID_FILE_CONTENT" }, { status: 400 });
      }
      const reencoded = await sharp(input).rotate().jpeg({ quality: 84 }).toBuffer();
      photoBytes = reencoded;
      mimeType = "image/jpeg";
    }

    const created = await db.transaction(async (tx) => {
      const row = (
        await tx
          .insert(offers)
          .values({
            communityId: parsed.data.communityId,
            userId: context.user.id,
            summary: parsed.data.summary,
            quantityText: parsed.data.quantityText,
            availableUntil: new Date(parsed.data.availableUntil),
            dropOffNote: parsed.data.dropOffNote,
          })
          .returning({ id: offers.id })
      )[0];

      if (photoBytes) {
        await tx.insert(offerPhotos).values({
          offerId: row.id,
          fileName: "photo.jpg",
          mimeType,
          byteSize: photoBytes.length,
          checksum: createHash("sha256").update(photoBytes).digest("hex"),
        });
      }
      return row;
    });

    if (photoBytes) {
      const dir = path.join(STORE, created.id);
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, "photo.jpg"), photoBytes);
    }

    return NextResponse.json({ id: created.id }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(request: Request) {
  try {
    const context = await requireUser();
    const communityId = new URL(request.url).searchParams.get("communityId");
    if (!communityId) return NextResponse.json({ error: "MISSING_COMMUNITY" }, { status: 400 });
    await requireMember(communityId);

    const rows = await getDb()
      .select({
        id: offers.id,
        summary: offers.summary,
        quantityText: offers.quantityText,
        availableUntil: offers.availableUntil,
        dropOffNote: offers.dropOffNote,
        status: offers.status,
        userId: offers.userId,
        hasPhoto: offerPhotos.id,
      })
      .from(offers)
      .leftJoin(offerPhotos, eq(offerPhotos.offerId, offers.id))
      .where(eq(offers.communityId, communityId))
      .orderBy(desc(offers.createdAt));

    return NextResponse.json({
      items: rows.map((offer) => ({
        id: offer.id,
        summary: offer.summary,
        quantityText: offer.quantityText,
        availableUntil: offer.availableUntil,
        dropOffNote: offer.dropOffNote,
        status: offer.status,
        isOwner: offer.userId === context.user.id,
        hasPhoto: Boolean(offer.hasPhoto),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
