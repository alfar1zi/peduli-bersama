import { describe, expect, it } from "vitest";
import { toMemberNeedCard } from "@/lib/dto/request";

const forbiddenValues = [
  "Siti Rahmawati",
  "+6281234567890",
  "Blok C7 No 12",
  "anak demam, tolong diam-diam",
  "RT 04 RW 02",
  "Jl. Melati No 9",
];

const raw = {
  id: "d7c1e7b0-5a1c-4f2e-9a11-3b2c4d5e6f70",
  category: "STAPLE_FOOD",
  householdSize: 4,
  days: 3,
  fitTags: ["SOFT_FOOD", "EASY_TO_OPEN"],
  urgency: "URGENT",
  handoverMode: "PICKUP_POINT",
  state: "VERIFIED" as const,
  submittedAt: new Date("2026-11-22T07:14:00.000Z"),
  displayName: "Siti Rahmawati",
  phone: "+6281234567890",
  unit: "Blok C7 No 12",
  privateNote: "anak demam, tolong diam-diam",
  address: "Jl. Melati No 9",
  rt: "RT 04 RW 02",
  tipText: "tetangga sebelah看起来 tidak makan",
};

const forbiddenKeys = [
  "displayName", "name", "phone", "phoneEnc", "unit", "address", "rt", "rw",
  "privateNote", "note", "tipText", "submitter", "neederId", "createdByUserId",
  "submittedAt", "verifiedAt", "closedAt", "expiresAt",
];

describe("member need card privacy", () => {
  it("serializes only the public card fields", () => {
    const card = toMemberNeedCard(raw, new Date("2026-11-22T10:20:00.000Z"));
    expect(Object.keys(card).sort()).toEqual([
      "ageBucket", "ageValue", "category", "days", "fitTags", "handoverMode",
      "householdSize", "id", "state", "urgency",
    ]);
  });

  it("leaks no identity, location, free text, or exact timestamp", () => {
    const payload = JSON.stringify(toMemberNeedCard(raw, new Date("2026-11-22T10:20:00.000Z")));
    for (const value of forbiddenValues) expect(payload).not.toContain(value);
    for (const key of forbiddenKeys) expect(payload).not.toContain(key);
    expect(payload).not.toContain("07:14");
    expect(payload).toContain('"ageBucket":"HOURS"');
    expect(payload).toContain('"ageValue":3');
  });

  it("does not alias the original tag array", () => {
    const card = toMemberNeedCard(raw);
    card.fitTags.push("CHANGED");
    expect(raw.fitTags).toEqual(["SOFT_FOOD", "EASY_TO_OPEN"]);
  });
});
