import { hashPhone, normalizePhone } from "./auth/crypto";

export const DEMO_CONTACTS = [
  { label: "Koordinator Demo", phone: "081111111111", role: "COORDINATOR" },
  { label: "Warga Demo 1", phone: "081234567890", role: "MEMBER" },
  { label: "Warga Demo 2", phone: "081234567891", role: "MEMBER" },
] as const;

export type DemoRole = (typeof DEMO_CONTACTS)[number]["role"];

export function demoPhoneHash(phone: string): string {
  return hashPhone(normalizePhone(phone));
}
