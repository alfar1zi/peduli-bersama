import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/coordinator/applications/route";
import { getDb } from "@/lib/db";
import { coordinatorApplicationFiles, coordinatorApplications } from "@/lib/db/schema";

const describeDatabase = process.env.DATABASE_URL ? describe : describe.skip;

const STORE = `${process.cwd()}/local-data/coordinator-docs`;

function buildForm(files: File[], overrides: Partial<{ fullName: string; phone: string; position: string; communityName: string }> = {}) {
  const form = new FormData();
  form.set("fullName", overrides.fullName ?? `Uji ${randomUUID().slice(0, 8)}`);
  form.set("phone", overrides.phone ?? "081200009999");
  form.set("position", overrides.position ?? "KETUA_RT");
  form.set("communityName", overrides.communityName ?? "RT 01 RW 02");
  for (const file of files) form.append("files", file);
  return form;
}

async function post(form: FormData) {
  return POST(
    new Request("http://localhost/api/coordinator/applications", {
      method: "POST",
      body: form,
      headers: { host: "localhost" },
    }),
  );
}

function pdf(name: string, size = 2048) {
  const head = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");
  return new File([head, Buffer.alloc(size)], name, { type: "application/pdf" });
}

describeDatabase("coordinator application endpoint", () => {
  it("stores the application, its files and the bytes on disk", async () => {
    const response = await post(buildForm([pdf("sk-pengurus.pdf"), pdf("bukti-kegiatan.pdf")]));
    expect(response.status).toBe(201);

    const body = (await response.json()) as { applicationId: string };
    const db = getDb();
    const rows = await db
      .select()
      .from(coordinatorApplications)
      .where(eq(coordinatorApplications.id, body.applicationId));
    expect(rows).toHaveLength(1);
    expect(rows[0].position).toBe("KETUA_RT");
    // Identity is stored the same way as a user's phone: hashed, never plain.
    expect(rows[0].phoneHash).toHaveLength(64);
    expect(rows[0].phoneEnc).not.toContain("081200009999");

    const files = await db
      .select()
      .from(coordinatorApplicationFiles)
      .where(eq(coordinatorApplicationFiles.applicationId, body.applicationId));
    expect(files).toHaveLength(2);
    expect(files.every((file) => file.byteSize > 0)).toBe(true);

    await rm(`${STORE}/${body.applicationId}`, { recursive: true, force: true });
    await db.delete(coordinatorApplications).where(eq(coordinatorApplications.id, body.applicationId));
  });

  it("refuses fewer than two files and writes nothing", async () => {
    // Scoped to this run's own community name: a table-wide count races with
    // the sibling spec that inserts its own application in parallel.
    const marker = `RT ${randomUUID().slice(0, 8)}`;
    const before = await getDb()
      .select()
      .from(coordinatorApplications)
      .where(eq(coordinatorApplications.communityName, marker));
    const response = await post(buildForm([pdf("satu.pdf")], { communityName: marker }));
    expect(response.status).toBe(400);
    const after = await getDb()
      .select()
      .from(coordinatorApplications)
      .where(eq(coordinatorApplications.communityName, marker));
    expect(after).toHaveLength(before.length);
  });

  it("refuses a type outside JPG and PDF", async () => {
    const text = new File([Buffer.alloc(1024, 1)], "catatan.txt", { type: "text/plain" });
    const response = await post(buildForm([pdf("a.pdf"), text]));
    expect(response.status).toBe(400);
    expect(((await response.json()) as { error: string }).error).toBe("INVALID_FILE_TYPE");
  });

  it("refuses a file over ten megabytes", async () => {
    const big = new File([Buffer.alloc(11 * 1024 * 1024, 0)], "besar.pdf", { type: "application/pdf" });
    const response = await post(buildForm([pdf("kecil.pdf"), big]));
    expect(response.status).toBe(400);
    expect(((await response.json()) as { error: string }).error).toBe("FILE_TOO_LARGE");
  });

  it("refuses a cross-origin post", async () => {
    const form = buildForm([pdf("a.pdf"), pdf("b.pdf")]);
    const response = await POST(
      new Request("http://localhost/api/coordinator/applications", {
        method: "POST",
        body: form,
        headers: { host: "localhost", origin: "https://evil.example" },
      }),
    );
    expect(response.status).toBe(403);
  });
});
