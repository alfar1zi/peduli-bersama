import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { requireAuthority } from "@/lib/auth/guards";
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
    await requireAuthority();

    const { id, fileId } = await params;
    const db = getDb();
    const where = and(
      eq(coordinatorApplicationFiles.id, fileId),
      eq(coordinatorApplicationFiles.applicationId, id),
    );
    let file: {
      id: string; fileName: string; mimeType: string; checksum: string;
      bytes: Buffer | null;
    } | undefined;
    try {
      file = await db
        .select({
          id: coordinatorApplicationFiles.id,
          fileName: coordinatorApplicationFiles.fileName,
          mimeType: coordinatorApplicationFiles.mimeType,
          checksum: coordinatorApplicationFiles.checksum,
          bytes: coordinatorApplicationFiles.bytes,
        })
        .from(coordinatorApplicationFiles)
        .where(where)
        .limit(1)
        .then((rows) => rows[0]);
    } catch {
      // Production may not have run the bytea migration yet. Fall back to the
      // metadata-only shape so the route answers clearly instead of a 500.
      file = await db
        .select({
          id: coordinatorApplicationFiles.id,
          fileName: coordinatorApplicationFiles.fileName,
          mimeType: coordinatorApplicationFiles.mimeType,
          checksum: coordinatorApplicationFiles.checksum,
        })
        .from(coordinatorApplicationFiles)
        .where(where)
        .limit(1)
        .then((rows) => rows[0] ? { ...rows[0], bytes: null } : undefined);
    }
    if (!file) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    // The application must still exist: a cascade-deleted row must not leave a
    // reachable document behind even if the byte file has not been swept yet.
    const [application] = await db
      .select({ id: coordinatorApplications.id })
      .from(coordinatorApplications)
      .where(eq(coordinatorApplications.id, id))
      .limit(1);
    if (!application) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    // Bytes live in the database first: serverless filesystems are ephemeral
    // and lose the local copy after a deploy or instance swap. The disk copy
    // is only a fallback for rows written before the bytea column existed.
    let bytes: Buffer | null = file.bytes ?? null;
    if (!bytes) {
      const directory = path.join(
        process.env.COORDINATOR_DOC_DIR ?? path.join(process.cwd(), "local-data", "coordinator-docs"),
        id,
      );
      const suffix = `-${file.checksum.slice(0, 12)}`;
      try {
        const names = await readdir(directory);
        const diskName = names.find((name) => name.endsWith(suffix));
        if (diskName) bytes = await readFile(path.join(directory, diskName));
      } catch {
        // fall through to the final 404
      }
    }
    if (!bytes) return NextResponse.json({ error: "FILE_MISSING" }, { status: 404 });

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
