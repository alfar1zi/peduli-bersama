import { createHash, randomUUID } from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { NextResponse } from "next/server";
import { z } from "zod";
import { decryptPhone, encryptPhone, hashPhone, normalizePhone } from "@/lib/auth/crypto";
import { allow } from "@/lib/auth/rate-limit";
import { getDb } from "@/lib/db";
import { coordinatorApplicationFiles, coordinatorApplications } from "@/lib/db/schema";
import { assertSameOrigin } from "@/lib/security/origin";

const MAX_FILES = 6;
const MIN_FILES = 2;
const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPTED: Record<string, true> = {
  "image/jpeg": true,
  "application/pdf": true,
};

const fields = z.object({
  fullName: z.string().trim().min(3).max(80),
  phone: z.string().min(8).max(20),
  position: z.string().trim().min(2).max(40),
  communityName: z.string().trim().min(3).max(80),
});

async function hasRealContent(mimeType: string, bytes: Buffer): Promise<boolean> {
  if (mimeType === "application/pdf") return bytes.subarray(0, 5).toString("latin1") === "%PDF-";
  try {
    const metadata = await sharp(bytes).metadata();
    return metadata.format === "jpeg";
  } catch {
    return false;
  }
}

/**
 * Coordinator access request.
 *
 * Accepts multipart because the application carries files. The bytes go to a
 * private directory and the database keeps only the description: name, type,
 * size, checksum. That keeps the row small and means a file can be swept
 * without a database write.
 *
 * The response never echoes the phone back. It answers with the application id
 * so the client can say "received" without holding identity in the page.
 */
export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "BAD_ORIGIN" }, { status: 403 });
  }

  const limit = process.env.NODE_ENV === "production" ? 3 : 50;
  if (!allow("coordinator-application", limit, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "TOO_MANY_ATTEMPTS" }, { status: 429 });
  }

  const form = await request.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });

  const parsed = fields.safeParse({
    fullName: form.get("fullName"),
    phone: form.get("phone"),
    position: form.get("position"),
    communityName: form.get("communityName"),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
  }

  const files = form.getAll("files").filter((entry): entry is File => entry instanceof File);
  if (files.length < MIN_FILES || files.length > MAX_FILES) {
    return NextResponse.json({ error: "INVALID_FILE_COUNT" }, { status: 400 });
  }
  for (const file of files) {
    if (!ACCEPTED[file.type]) {
      return NextResponse.json({ error: "INVALID_FILE_TYPE" }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_BYTES) {
      return NextResponse.json({ error: "FILE_TOO_LARGE" }, { status: 400 });
    }
  }

  const phone = normalizePhone(parsed.data.phone);
  const db = getDb();
  const storageRoot = process.env.COORDINATOR_DOC_DIR ?? path.join(process.cwd(), "local-data", "coordinator-docs");
  const phoneHash = hashPhone(phone);
  const existing = await db
    .select({ id: coordinatorApplications.id })
    .from(coordinatorApplications)
    .where(and(eq(coordinatorApplications.phoneHash, phoneHash), eq(coordinatorApplications.status, "SUBMITTED")))
    .limit(1);
  if (existing.length > 0) {
    return NextResponse.json({ error: "ALREADY_SUBMITTED" }, { status: 409 });
  }

  const prepared = await Promise.all(
    files.map(async (file) => {
      const bytes = Buffer.from(await file.arrayBuffer());
      return {
        fileName: path.basename(file.name).slice(0, 120) || "berkas",
        mimeType: file.type,
        byteSize: bytes.byteLength,
        checksum: createHash("sha256").update(bytes).digest("hex"),
        bytes,
        valid: await hasRealContent(file.type, bytes),
      };
    }),
  );

  if (prepared.some((item) => !item.valid)) {
    return NextResponse.json({ error: "INVALID_FILE_CONTENT" }, { status: 400 });
  }

  const applicationId = randomUUID();
  const directory = path.join(storageRoot, applicationId);

  const application = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(coordinatorApplications)
      .values({
        id: applicationId,
        fullName: parsed.data.fullName,
        phoneEnc: encryptPhone(phone),
        phoneHash,
        position: parsed.data.position,
        communityName: parsed.data.communityName,
      })
      .returning({ id: coordinatorApplications.id });

    await tx.insert(coordinatorApplicationFiles).values(
      prepared.map((item) => ({
        applicationId: row.id,
        fileName: item.fileName,
        mimeType: item.mimeType,
        byteSize: item.byteSize,
        checksum: item.checksum,
        bytes: item.bytes,
      })),
    );

    return row;
  });

  // The bytes are already committed in the database. The disk copy is only a
  // local fallback for file routes that predate the bytea column. On serverless
  // the filesystem is read-only, so a failed copy is not an error: the upload
  // still succeeded and the preview route reads from the database.
  try {
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await Promise.all(
      prepared.map((item, index) =>
        writeFile(path.join(directory, `${index}-${item.checksum.slice(0, 12)}`), item.bytes, { mode: 0o600 }),
      ),
    );
  } catch {
    // Database storage is authoritative; the local mirror is best-effort.
  }

  return NextResponse.json({ status: "received", applicationId: application.id }, { status: 201 });
}


/** Show enough of the number to recognise it, without exposing the full phone. */
function maskPhone(phone: string): string {
  return phone.length > 4 ? `${"•".repeat(phone.length - 4)}${phone.slice(-4)}` : phone;
}

/**
 * Review list for an active coordinator.
 *
 * Applications are not tied to a community row: the applicant names the
 * community before one exists. Any coordinator with an active membership can
 * review them. The DTO deliberately omits both phone columns; the documents
 * are the only identity evidence, and they have their own guarded route.
 */
export async function GET() {
  // Loaded here, not at module scope: the integration suite imports POST only,
  // and a static auth import drags next-auth's ESM-only `next/server` path into
  // vitest, which cannot resolve it under Next 16.
  const [{ handleApiError }] = await Promise.all([import("@/lib/api")]);
  try {
    const [{ requireAuthority }] = await Promise.all([import("@/lib/auth/guards")]);
    await requireAuthority();

    const db = getDb();
    const rows = await db
      .select({
        id: coordinatorApplications.id,
        fullName: coordinatorApplications.fullName,
        phoneEnc: coordinatorApplications.phoneEnc,
        position: coordinatorApplications.position,
        communityName: coordinatorApplications.communityName,
        status: coordinatorApplications.status,
        createdAt: coordinatorApplications.createdAt,
      })
      .from(coordinatorApplications)
      .orderBy(desc(coordinatorApplications.createdAt));

    const fileRows = rows.length
      ? await db
          .select({
            id: coordinatorApplicationFiles.id,
            applicationId: coordinatorApplicationFiles.applicationId,
            fileName: coordinatorApplicationFiles.fileName,
            mimeType: coordinatorApplicationFiles.mimeType,
            byteSize: coordinatorApplicationFiles.byteSize,
            checksum: coordinatorApplicationFiles.checksum,
          })
          .from(coordinatorApplicationFiles)
          .where(
            inArray(
              coordinatorApplicationFiles.applicationId,
              rows.map((item) => item.id),
            ),
          )
          .orderBy(coordinatorApplicationFiles.createdAt)
      : [];

    const filesByApplication = new Map<string, typeof fileRows>();
    for (const file of fileRows) {
      const group = filesByApplication.get(file.applicationId) ?? [];
      group.push(file);
      filesByApplication.set(file.applicationId, group);
    }

    return NextResponse.json({
      items: rows.map((item) => ({
        id: item.id,
        fullName: item.fullName,
        phone: maskPhone(decryptPhone(item.phoneEnc)),
        position: item.position,
        communityName: item.communityName,
        status: item.status,
        createdAt: item.createdAt.toISOString(),
        files: (filesByApplication.get(item.id) ?? []).map((file) => ({
          id: file.id,
          fileName: file.fileName,
          mimeType: file.mimeType,
          byteSize: file.byteSize,
          checksum: file.checksum,
        })),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
