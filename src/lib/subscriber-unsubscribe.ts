import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { normaliseReaderEmail } from "@/lib/reader-auth";

function encryptionKey() {
  const secret = process.env.ADMIN_SESSION_SECRET?.trim() || process.env.ADMIN_PASSWORD?.trim();
  if (!secret) throw new Error("Unsubscribe links require the configured admin session secret.");
  return createHash("sha256").update("buriet-subscriber-unsubscribe\0").update(secret).digest();
}

export function createUnsubscribeToken(emailInput: string) {
  const email = normaliseReaderEmail(emailInput);
  if (!email) throw new Error("A valid subscriber email is required.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(email, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

export function readUnsubscribeToken(token: string) {
  if (!/^[A-Za-z0-9_-]{40,256}$/.test(token)) return null;
  try {
    const decoded = Buffer.from(token, "base64url");
    if (decoded.length < 29) return null;
    const iv = decoded.subarray(0, 12);
    const tag = decoded.subarray(12, 28);
    const encrypted = decoded.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
    decipher.setAuthTag(tag);
    const email = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
    return normaliseReaderEmail(email);
  } catch {
    return null;
  }
}
