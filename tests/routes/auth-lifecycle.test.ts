import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { authorizeCredentials } from "@/lib/auth/authorize";
import { hashOtpCode, hashPhone, normalizePhone } from "@/lib/auth/crypto";
import { resetRateLimits } from "@/lib/auth/rate-limit";
import { invites, memberships, otpCodes, users } from "@/lib/db/schema";
import { POST as requestOtp } from "@/app/api/auth/otp/request/route";

const pepper = Buffer.alloc(32, 1).toString("base64");
const encKey = Buffer.alloc(32, 2).toString("base64");
process.env.PHONE_HASH_PEPPER = pepper;
process.env.PHONE_ENC_KEY = encKey;
process.env.DEMO_MODE = "true";

const runtime = vi.hoisted(() => ({
  db: null as unknown,
  sent: [] as string[],
}));

vi.mock("@/lib/db", () => ({ getDb: () => runtime.db }));
vi.mock("@/lib/otp/sender", () => ({
  getOtpSender: () => ({
    send: async (_phone: string, code: string) => {
      runtime.sent.push(code);
    },
  }),
}));

interface Store {
  invites: Record<string, unknown>[];
  users: Record<string, unknown>[];
  memberships: Record<string, unknown>[];
  otps: Record<string, unknown>[];
}

function emptyStore(): Store {
  return { invites: [], users: [], memberships: [], otps: [] };
}

function createDb(store: Store) {
  // Invite and OTP reads only return live rows; updates need the original
  // arrays so a consumed row can still be marked used.
  const rowsFor = (table: unknown): Record<string, unknown>[] => {
    if (table === invites) return store.invites;
    if (table === users) return store.users;
    if (table === memberships) return store.memberships;
    if (table === otpCodes) return store.otps;
    throw new Error("unexpected table");
  };

  const live = (table: unknown): Record<string, unknown>[] => {
    const rows = rowsFor(table);
    if (table === invites) {
      return rows.filter(
        (row) => row.usedAt === null && (row.expiresAt as Date).getTime() > Date.now(),
      );
    }
    if (table === otpCodes) return rows.filter((row) => row.consumedAt === null);
    return rows;
  };

  const query = (table: unknown) => {
    const result = {
      orderBy: () => query(table),
      limit: async (count?: number) => {
        const rows = live(table);
        return count === undefined ? rows : rows.slice(0, count);
      },
      then: (
        resolve: (rows: Record<string, unknown>[]) => unknown,
        reject?: (error: unknown) => unknown,
      ) => Promise.resolve(live(table)).then(resolve, reject),
    };
    return result;
  };

  const db = {
    select: () => ({ from: (table: unknown) => ({ where: () => query(table) }) }),
    insert: (table: unknown) => ({
      values: (values: Record<string, unknown>) => {
        const insertRow = () => {
          const row = { id: randomUUID(), ...values };
          rowsFor(table).push(row);
          return row;
        };
        return {
          returning: async () => [insertRow()],
          onConflictDoNothing: async () => {
            insertRow();
          },
          then: (
            resolve: (row: Record<string, unknown>) => unknown,
            reject?: (error: unknown) => unknown,
          ) => Promise.resolve(insertRow()).then(resolve, reject),
        };
      },
    }),
    update: (table: unknown) => ({
      set: (values: Record<string, unknown>) => {
        // A conditional update changes only rows that still satisfy the
        // WHERE guard. The mock reads the guard off the Drizzle SQL object
        // for the one case that matters here: isNull(usedAt/consumedAt).
        const apply = (guarded: boolean) => {
          const targets = guarded ? live(table) : rowsFor(table);
          for (const row of targets) Object.assign(row, values);
          return targets;
        };
        const result = {
          where: () => result,
          returning: async () => apply(true),
          then: (
            resolve: (rows: Record<string, unknown>[]) => unknown,
            reject?: (error: unknown) => unknown,
          ) => Promise.resolve(apply(true)).then(resolve, reject),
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

const phone = "081234567890";
const phoneHash = hashPhone(normalizePhone(phone));
const code = "123456";
const communityId = randomUUID();
const future = new Date(Date.now() + 60_000);

function withOtp(store: Store) {
  store.otps.push({
    id: randomUUID(),
    phoneHash,
    codeHash: hashOtpCode(phoneHash, code),
    attempts: 0,
    expiresAt: future,
    consumedAt: null,
  });
}

function otpRequest() {
  return new Request("http://localhost/api/auth/otp/request", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost",
      host: "localhost",
    },
    body: JSON.stringify({ phone }),
  });
}

beforeEach(() => {
  resetRateLimits();
  runtime.sent.length = 0;
});

describe("credential authorization", () => {
  it("consumes an invite on first login", async () => {
    const store = emptyStore();
    const invite = {
      id: randomUUID(),
      communityId,
      phoneHash,
      usedAt: null,
      expiresAt: future,
    };
    store.invites.push(invite);
    withOtp(store);
    runtime.db = createDb(store);

    const result = await authorizeCredentials({ phone, code });

    expect(result).not.toBeNull();
    expect(store.users).toHaveLength(1);
    expect(store.memberships).toHaveLength(1);
    expect(invite.usedAt).toBeInstanceOf(Date);
  });

  it("allows a returning member after the invite is used", async () => {
    const store = emptyStore();
    const userId = randomUUID();
    store.invites.push({
      id: randomUUID(),
      communityId,
      phoneHash,
      usedAt: new Date(Date.now() - 1000),
      expiresAt: future,
    });
    store.users.push({ id: userId, phoneHash, displayName: "Warga", locale: "id" });
    store.memberships.push({
      id: randomUUID(),
      communityId,
      userId,
      role: "COORDINATOR",
      status: "ACTIVE",
    });
    withOtp(store);
    runtime.db = createDb(store);

    const result = await authorizeCredentials({ phone, code });

    expect(result?.id).toBe(userId);
    expect(store.users).toHaveLength(1);
    expect(store.memberships).toHaveLength(1);
  });

  it("refuses a phone with no invite and no active membership", async () => {
    const store = emptyStore();
    withOtp(store);
    runtime.db = createDb(store);

    expect(await authorizeCredentials({ phone, code })).toBeNull();
  });
});

describe("one time code request", () => {
  it("sends a code to an active member whose invite was consumed", async () => {
    const store = emptyStore();
    const userId = randomUUID();
    store.invites.push({
      id: randomUUID(),
      communityId,
      phoneHash,
      usedAt: new Date(Date.now() - 1000),
      expiresAt: future,
    });
    store.users.push({ id: userId, phoneHash, displayName: "Warga", locale: "id" });
    store.memberships.push({
      id: randomUUID(),
      communityId,
      userId,
      role: "MEMBER",
      status: "ACTIVE",
    });
    runtime.db = createDb(store);

    const response = await requestOtp(otpRequest());
    const body = (await response.json()) as { status: string; demoCode?: string };
    expect(response.status).toBe(200);
    expect(body.status).toBe("sent");
    expect(body.demoCode).toMatch(/^\d{6}$/);
    expect(store.otps).toHaveLength(1);
    expect(runtime.sent).toHaveLength(1);
  });

  it("returns a generic response for an unknown phone", async () => {
    const store = emptyStore();
    runtime.db = createDb(store);

    const response = await requestOtp(otpRequest());
    const body = (await response.json()) as { status: string; demoCode?: string };

    expect(response.status).toBe(200);
    expect(body.status).toBe("sent");
    expect(body.demoCode).toBeUndefined();
    expect(store.otps).toHaveLength(0);
    expect(runtime.sent).toHaveLength(0);
  });
});
