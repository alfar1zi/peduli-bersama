import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";

const KEY_BYTES = 32;

function keyFromEnv(name: string): Buffer {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  const decoded = Buffer.from(value, "base64");
  if (decoded.length !== KEY_BYTES) {
    throw new Error(`${name} must decode to ${KEY_BYTES} bytes`);
  }
  return decoded;
}

export function normalizePhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.startsWith("62")) return `+${digits}`;
  if (digits.startsWith("0")) return `+62${digits.slice(1)}`;
  return `+${digits}`;
}

export function hashPhone(phone: string): string {
  return createHmac("sha256", keyFromEnv("PHONE_HASH_PEPPER"))
    .update(`phone:${phone}`)
    .digest("hex");
}

export function encryptPhone(phone: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFromEnv("PHONE_ENC_KEY"), iv);
  const encrypted = Buffer.concat([cipher.update(phone, "utf8"), cipher.final()]);
  const parts = [iv, cipher.getAuthTag(), encrypted];
  return parts.map((part) => part.toString("base64")).join(".");
}

export function decryptPhone(value: string): string {
  const parts = value.split(".").map((part) => Buffer.from(part, "base64"));
  if (parts.length !== 3) throw new Error("invalid encrypted phone format");
  const decipher = createDecipheriv("aes-256-gcm", keyFromEnv("PHONE_ENC_KEY"), parts[0]);
  decipher.setAuthTag(parts[1]);
  return Buffer.concat([decipher.update(parts[2]), decipher.final()]).toString("utf8");
}

export function hashOtpCode(phoneHash: string, code: string): string {
  return createHmac("sha256", keyFromEnv("PHONE_HASH_PEPPER"))
    .update(`otp:${phoneHash}:${code}`)
    .digest("hex");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(`session:${token}`).digest("hex");
}

export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function generateOtpCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function safeEqualHex(a: string, b: string): boolean {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  if (left.length !== right.length || left.length === 0) return false;
  return timingSafeEqual(left, right);
}
