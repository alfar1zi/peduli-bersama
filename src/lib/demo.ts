import { hashPhone, normalizePhone } from "./auth/crypto";

export const DEMO_CONTACTS = [
  { label: "Ibu Sari", phone: "081111111111", role: "COORDINATOR" },
  { label: "Bang Dimas", phone: "081234567890", role: "MEMBER" },
  { label: "Kak Rina", phone: "081234567891", role: "MEMBER" },
] as const;

export type DemoRole = (typeof DEMO_CONTACTS)[number]["role"];

export function demoPhoneHash(phone: string): string {
  return hashPhone(normalizePhone(phone));
}
