import { describe, expect, it } from "vitest";
import { normalizePhone } from "@/lib/auth/crypto";
import { DEMO_CONTACTS, demoPhoneHash } from "@/lib/demo";

const pepper = Buffer.alloc(32, 3).toString("base64");
process.env.PHONE_HASH_PEPPER = pepper;

describe("demo contacts", () => {
  it("hashes every seeded phone the same way login does", () => {
    const hashes = DEMO_CONTACTS.map((contact) => demoPhoneHash(contact.phone));

    for (const hash of hashes) expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(new Set(hashes).size).toBe(DEMO_CONTACTS.length);
    expect(demoPhoneHash("081234567890")).toBe(demoPhoneHash("+62 812-3456-7890"));
    expect(normalizePhone(DEMO_CONTACTS[1].phone)).toBe("+6281234567890");
  });
});
