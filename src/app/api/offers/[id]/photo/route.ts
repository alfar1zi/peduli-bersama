import { readFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { requireUser } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { offerPhotos, offers } from "@/lib/db/schema";

/** The public photo of the food itself, readable by any signed-in member. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await requireUser();
    const db = getDb();

    const offer = (await db.select({ status: offers.status }).from(offers).where(eq(offers.id, id)).limit(1))[0];
    if (!offer || !["OPEN", "MATCHED"].includes(offer.status)) {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }

    const photo = (
      await db.select().from(offerPhotos).where(eq(offerPhotos.offerId, id)).limit(1)
    )[0];
    if (!photo) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    const bytes = await readFile(path.join(process.cwd(), "local-data", "offer-photos", id, "photo.jpg"));
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "content-type": photo.mimeType,
        "cache-control": "public, max-age=3600",
        "content-length": String(bytes.length),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
