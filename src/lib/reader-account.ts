// Server-only: password-based reader accounts stored in Parse. Signing in this way
// skips the email-verification link entirely — the password itself is the credential.
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { config, textValue, writeHeaders, type ParseRecord } from "@/lib/parse";
import { normaliseReaderEmail } from "@/lib/reader-auth";

const ACCOUNT_CLASS = "ReaderAccount";
export const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 200;
const MAX_NAME_LENGTH = 80;

export class ReaderAccountError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message);
  }
}

function hashPassword(password: string, salt?: string) {
  const saltValue = salt ?? randomBytes(16).toString("base64url");
  return `s2$${saltValue}$${scryptSync(password, saltValue, 32).toString("base64url")}`;
}

function verifyPassword(password: string, stored: string) {
  const [version, salt, expected] = stored.split("$");
  if (version !== "s2" || !salt || !expected) return false;
  const actual = scryptSync(password, salt, 32);
  const wanted = Buffer.from(expected, "base64url");
  return actual.length === wanted.length && timingSafeEqual(actual, wanted);
}

export function assertValidPassword(password: string) {
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    throw new ReaderAccountError(`Passwords must be ${MIN_PASSWORD_LENGTH}-${MAX_PASSWORD_LENGTH} characters.`);
  }
}

async function findAccount(email: string): Promise<ParseRecord | null> {
  const { url } = config();
  const parameters = new URLSearchParams({ where: JSON.stringify({ email }), limit: "1" });
  const response = await fetch(`${url}/classes/${ACCOUNT_CLASS}?${parameters}`, {
    headers: writeHeaders(),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await response.json().catch(() => ({}))) as { results?: ParseRecord[]; error?: string; code?: number };
  if (!response.ok) {
    if (body.code === 101) return null;
    throw new ReaderAccountError(body.error || `Parse returned ${response.status}.`, 503);
  }
  return body.results?.[0] ?? null;
}

export async function registerReaderAccount(emailInput: string, password: string, displayName: string) {
  const email = normaliseReaderEmail(emailInput);
  if (!email) throw new ReaderAccountError("Enter a valid email address.");
  assertValidPassword(password);
  if (await findAccount(email)) throw new ReaderAccountError("An account with this email already exists. Sign in instead.", 409);

  const { url } = config();
  const response = await fetch(`${url}/classes/${ACCOUNT_CLASS}`, {
    method: "POST",
    headers: writeHeaders(),
    body: JSON.stringify({
      email,
      passwordHash: hashPassword(password),
      ...(displayName.trim() ? { displayName: displayName.trim().slice(0, MAX_NAME_LENGTH) } : {}),
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new ReaderAccountError(body.error || `Parse returned ${response.status}.`, 503);
  return email;
}

export async function authenticateReaderAccount(emailInput: string, password: string) {
  const email = normaliseReaderEmail(emailInput);
  if (!email) return null;
  const record = await findAccount(email);
  const stored = typeof record?.passwordHash === "string" ? record.passwordHash : "";
  if (!record || !stored || !verifyPassword(password, stored)) return null;
  return { email, displayName: textValue(record.displayName).trim().slice(0, MAX_NAME_LENGTH) };
}

export async function changeReaderPassword(email: string, currentPassword: string, newPassword: string) {
  const record = await findAccount(email);
  const stored = typeof record?.passwordHash === "string" ? record.passwordHash : "";
  if (!record || !stored) throw new ReaderAccountError("This account was created with email sign-in and has no password to change.", 404);
  if (!verifyPassword(currentPassword, stored)) throw new ReaderAccountError("The current password is incorrect.", 401);
  assertValidPassword(newPassword);

  const { url } = config();
  const response = await fetch(`${url}/classes/${ACCOUNT_CLASS}/${record.objectId}`, {
    method: "PUT",
    headers: writeHeaders(),
    body: JSON.stringify({ passwordHash: hashPassword(newPassword) }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new ReaderAccountError(body.error || `Parse returned ${response.status}.`, 503);
}
