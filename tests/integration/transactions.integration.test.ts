import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb } from "@/lib/db";
import { communities } from "@/lib/db/schema";

const describeDatabase = process.env.DATABASE_URL ? describe : describe.skip;

describeDatabase("database transactions", () => {
  it("rolls back every write when the transaction fails", async () => {
    const db = getDb();
    const tag = randomUUID();
    let communityId = "";

    await expect(
      db.transaction(async (tx) => {
        const created = (
          await tx
            .insert(communities)
            .values({ name: tag, type: "CLUSTER", settings: {} })
            .returning({ id: communities.id })
        )[0];
        communityId = created.id;
        throw new Error("force rollback");
      }),
    ).rejects.toThrow("force rollback");

    const rows = await db.select().from(communities).where(eq(communities.id, communityId));
    expect(rows).toHaveLength(0);
  });
});
