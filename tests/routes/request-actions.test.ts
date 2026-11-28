import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getRequestDetail } from "@/app/api/requests/[id]/route";
import { POST as postAskInfo } from "@/app/api/coordinator/requests/[id]/ask-info/route";
import { POST as postAnswerInfo } from "@/app/api/requests/[id]/answer-info/route";
import { askInfoMeta } from "@/lib/domain/eventMeta";

const runtime = vi.hoisted(() => ({
  store: {
    requests: [] as Record<string, unknown>[],
    needers: [] as Record<string, unknown>[],
    memberships: [] as Record<string, unknown>[],
    events: [] as Record<string, unknown>[],
    notifications: [] as Record<string, unknown>[],
    claims: [] as Record<string, unknown>[],
  },
  user: { id: "", communities: [] as { id: string; role: string; status: string }[] },
}));

vi.mock("@/lib/db", () => ({ getDb: () => createDb() }));
vi.mock("@/lib/auth/guards", () => ({
  AuthError: class AuthError extends Error {
    status: number;
    constructor(message: string, status = 403) {
      super(message);
      this.status = status;
    }
  },
  requireUser: async () => ({
    user: runtime.user,
    memberships: runtime.user.communities.map((item) => ({ communityId: item.id, role: item.role, status: item.status, userId: runtime.user.id })),
  }),
  requireMember: async () => ({
    user: runtime.user,
    memberships: runtime.user.communities.map((item) => ({ communityId: item.id, role: item.role, status: item.status, userId: runtime.user.id })),
  }),
}));

function createDb() {
  const rows = (table: unknown): Record<string, unknown>[] => {
    if (table === undefined) return [];
    const name = (table as { [key: symbol]: unknown })[Symbol.for("drizzle:Name")];
    const key = typeof name === "string" ? name : "";
    return (runtime.store as Record<string, Record<string, unknown>[]>)[key] ?? [];
  };

  const chain = (table: unknown) => {
    const result = {
      where: () => result,
      innerJoin: () => result,
      orderBy: () => result,
      limit: async (count?: number) => {
        const found = rows(table);
        return count === undefined ? found : found.slice(0, count);
      },
      then: (
        resolve: (value: Record<string, unknown>[]) => unknown,
        reject?: (error: unknown) => unknown,
      ) => Promise.resolve(rows(table)).then(resolve, reject),
    };
    return result;
  };

  const db = {
    select: () => ({ from: (table: unknown) => chain(table) }),
    insert: (table: unknown) => ({
      values: (values: Record<string, unknown>) => ({
        returning: async () => {
          const row = { id: randomUUID(), ...values };
          rows(table).push(row);
          return [row];
        },
        onConflictDoNothing: async () => {
          rows(table).push({ id: randomUUID(), ...values });
        },
        then: (
          resolve: (value: Record<string, unknown>) => unknown,
          reject?: (error: unknown) => unknown,
        ) => {
          const row = { id: randomUUID(), ...values };
          rows(table).push(row);
          return Promise.resolve(row).then(resolve, reject);
        },
      }),
    }),
    update: (table: unknown) => ({
      set: (values: Record<string, unknown>) => {
        const apply = () => {
          const changed = rows(table);
          for (const row of changed) Object.assign(row, values);
          return changed;
        };
        const result = {
          where: () => result,
          returning: async () => apply(),
          then: (resolve: (rows: Record<string, unknown>[]) => unknown, reject?: (error: unknown) => unknown) =>
            Promise.resolve(apply()).then(resolve, reject),
        };
        return result;
      },
    }),
  };
  return {
    ...db,
    transaction: async <T>(run: (tx: typeof db) => Promise<T>) => run(db),
  };
}

const communityId = randomUUID();
const neederId = randomUUID();
const requestId = randomUUID();

beforeEach(async () => {
  for (const key of Object.keys(runtime.store)) {
    (runtime.store as Record<string, Record<string, unknown>[]>)[key] = [];
  }
  runtime.user = { id: randomUUID(), communities: [] };
  runtime.store.needers.push({
    id: neederId,
    userId: randomUUID(),
    privateLabel: "Rumah A",
  });
  runtime.store.requests.push({
    id: requestId,
    communityId,
    neederId,
    createdByUserId: randomUUID(),
    state: "SUBMITTED",
    category: "FOOD",
    householdSize: 3,
    days: 2,
    fitTags: [],
    urgency: "NORMAL",
    handoverMode: "PICKUP_POINT",
    privateNote: "rahasia",
    closeOutcome: null,
    submittedAt: new Date(),
  });
});

async function call(route: (request: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>, body: Record<string, unknown> = {}) {
  return route(
    new Request("http://localhost/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: requestId }) },
  );
}

describe("request detail privacy", () => {
  it("hides identity fields from an unrelated member", async () => {
    const response = await getRequestDetail(new Request("http://localhost/"), {
      params: Promise.resolve({ id: requestId }),
    });
    const payload = (await response.json()) as Record<string, unknown>;
    expect(response.status).toBe(200);
    expect(payload).toHaveProperty("card");
    expect(JSON.stringify(payload)).not.toContain("rahasia");
    expect(JSON.stringify(payload)).not.toContain("Rumah A");
  });

  it("shows private fields to a coordinator", async () => {
    runtime.user.communities.push({ id: communityId, role: "COORDINATOR", status: "ACTIVE" });
    const response = await getRequestDetail(new Request("http://localhost/"), {
      params: Promise.resolve({ id: requestId }),
    });
    const payload = (await response.json()) as { detail: { privateNote: string | null } };
    expect(response.status).toBe(200);
    expect(payload.detail.privateNote).toBe("rahasia");
  });
});

describe("request actions", () => {
  it("moves a submitted request to needs-info and records the question", async () => {
    runtime.user.communities.push({ id: communityId, role: "COORDINATOR", status: "ACTIVE" });
    const response = await call(postAskInfo, { question: "Apakah masih tersedia?" });
    expect(response.status).toBe(200);
    expect(runtime.store.requests[0].state).toBe("NEEDS_INFO");
    const meta = askInfoMeta.safeParse(runtime.store.events[0]?.meta);
    expect(meta.success).toBe(true);
    if (meta.success) expect(meta.data.question).toBe("Apakah masih tersedia?");
  });

  it("moves an answered request back to submitted and notifies coordinators", async () => {
    runtime.store.requests[0].state = "NEEDS_INFO";
    runtime.user.id = runtime.store.needers[0].userId as string;
    runtime.store.memberships.push({
      userId: randomUUID(),
      communityId,
      role: "COORDINATOR",
      status: "ACTIVE",
    });
    const response = await call(postAnswerInfo, { answer: "Masih tersedia" });
    expect(response.status).toBe(200);
    expect(runtime.store.requests[0].state).toBe("SUBMITTED");
    expect(runtime.store.notifications).toHaveLength(1);
  });
});
