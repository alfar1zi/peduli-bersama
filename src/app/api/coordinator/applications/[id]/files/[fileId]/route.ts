import { readFile } from "node:fs/promises";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { requireCoordinator } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { coordinatorApplicationFiles, coordinatorApplications } from "@/lib/db/schema";

/**
 * Serve one uploaded supporting document to an active coordinator.
 *
 * The file is found by its database row, never by a client-supplied path or
 * filename: the UUID identifies the row, and the disk name is rebuilt from
 * the row's checksum and its position in the application's ordered file list.
 * That keeps traversal impossible and matches the POST writer exactly.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; fileId: string }> },
) {
  try {
    const communityId = new URL(request.url).searchParams.get("communityId");
    if (!communityId) return NextResponse.json({ error: "MISSING_COMMUNITY" }, { status: 400 });
    await requireCoordinator(communityId);

    const { id, fileId } = await params;
    const db = getDb();
    const [file] = await db
      .select()
      .from(coordinatorApplicationFiles)
      .where(
        and(
          eq(coordinatorApplicationFiles.id, fileId),
          eq(coordinatorApplicationFiles.applicationId, id),
        ),
      )
      .limit(1);
    if (!file) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    // The application must still exist: a cascade-deleted row must not leave a
    // reachable document behind even if the byte file has not been swept yet.
    const [application] = await db
      .select({ id: coordinatorApplications.id })
      .from(coordinatorApplications)
      .where(eq(coordinatorApplications.id, id))
      .limit(1);
    if (!application) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    // POST writes `${index}-${checksum.slice(0,12)}` in insertion order, with
    // no createdAt ordering implied. Recover the index with createdAt+id as
    // the stable tie-breaker, matching the write order for a single request.
    const siblings = await db
      .select({ id: coordinatorApplicationFiles.id })
      .from(coordinatorApplicationFiles)
      .where(eq(coordinatorApplicationFiles.applicationId, id))
      .orderBy(coordinatorApplicationFiles.createdAt, coordinatorApplicationFiles.id);
    const index = siblings.findIndex((item) => item.id === fileId);
    if (index < 0) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    const diskName = `${index}-${file.checksum.slice(0, 12)}`;
    let bytes: Buffer;
    try {
      bytes = await readFile(
        path.join(
          process.env.COORDINATOR_DOC_DIR ?? path.join(process.cwd(), "local-data", "coordinator-docs"),
          id,
          diskName,
        ),
      );
    } catch {
      return NextResponse.json({ error: "FILE_MISSING" }, { status: 404 });
    }

    // RFC 6266: quote and strip control characters and quotes from the
    // display name (ASVS 5.4.1/5.4.2). The disk name stays internal.
    const displayName = path.basename(file.fileName).replace(/["\r\n\\]/g, "").slice(0, 120) || "berkas";
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": file.mimeType,
        "Content-Length": String(bytes.byteLength),
        "Content-Disposition": `inline; filename="${displayName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
