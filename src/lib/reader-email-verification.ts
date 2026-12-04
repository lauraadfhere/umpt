import { createHash, randomBytes } from "node:crypto";
import { routing } from "@/i18n/routing";
import { config, textValue, writeHeaders, type ParseRecord } from "@/lib/parse";
import { sendTransactionalEmail } from "@/lib/email";
import { normaliseReaderEmail } from "@/lib/reader-auth";
import { readerVerificationEmail } from "@/lib/reader-verification-email";
import { localeUrl } from "@/lib/seo";

const VERIFICATION_CLASS = "ReaderEmailVerification";
const RATE_LIMIT_CLASS = "ReaderVerificationRateLimit";
const VERIFICATION_TTL_MS = 20 * 60 * 1000;
const EMAIL_COOLDOWN_MS = 60 * 1000;
const EMAIL_DAILY_LIMIT = 5;
const IP_HOURLY_LIMIT = 10;
const SERVICE_PER_MINUTE_LIMIT = 8;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

type ParseResponse = { results?: ParseRecord[]; error?: string; code?: number };

function hash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function emailDisplayName(email: string) {
  const localPart = email.split("@")[0]?.replace(/[._+-]+/g, " ").trim() || "Reader";
  return localPart.replace(/\b\w/g, (character) => character.toUpperCase()).slice(0, 80);
}

function localeValue(value: unknown) {
  return typeof value === "string" && (routing.locales as readonly string[]).includes(value) ? value : "en";
}

function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return request.headers.get("cf-connecting-ip")?.trim() || forwarded || "";
}

async function findRecord(className: string, where: Record<string, unknown>): Promise<ParseRecord | null> {
  const { url } = config();
  const parameters = new URLSearchParams({ where: JSON.stringify(where), limit: "1" });
  const response = await fetch(`${url}/classes/${className}?${parameters}`, {
    headers: writeHeaders(),
    cache: "no-store",
  });
  const body = (await response.json().catch(() => ({}))) as ParseResponse;
  if (!response.ok) {
    if (body.code === 101) return null;
    throw new Error(body.error || `Parse returned ${response.status}.`);
  }
  return body.results?.[0] ?? null;
}

async function saveRecord(className: string, existing: ParseRecord | null, fields: Record<string, unknown>) {
  const { url } = config();
  const hasId = typeof existing?.objectId === "string" && Boolean(existing.objectId);
  const response = await fetch(hasId ? `${url}/classes/${className}/${existing.objectId}` : `${url}/classes/${className}`, {
    method: hasId ? "PUT" : "POST",
    headers: writeHeaders(),
    body: JSON.stringify(fields),
    cache: "no-store",
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(body.error || `Parse returned ${response.status}.`);
}

async function reserveRateLimit(key: string, windowMs: number, maximum: number, minimumIntervalMs = 0) {
  const record = await findRecord(RATE_LIMIT_CLASS, { key });
  const now = Date.now();
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const currentWindow = Number(record?.windowStart) === windowStart;
  const count = currentWindow ? Number(record?.count) || 0 : 0;
  const lastSentAt = Number(record?.lastSentAt) || 0;
  if (count >= maximum || (minimumIntervalMs > 0 && now - lastSentAt < minimumIntervalMs)) return false;
  await saveRecord(RATE_LIMIT_CLASS, record, { key, windowStart, count: count + 1, lastSentAt: now });
  return true;
}

export async function requestReaderEmailVerification(emailInput: string, localeInput: unknown, request: Request) {
  const email = normaliseReaderEmail(emailInput);
  if (!email) throw new Error("Enter a valid email address.");
  if (!process.env.OQUMAIL_API_KEY?.trim()) throw new Error("Email delivery is not configured. Set OQUMAIL_API_KEY.");
  const locale = localeValue(localeInput);
  const emailKey = `email:${hash(email)}`;
  const ip = clientIp(request);
  const emailAllowed = await reserveRateLimit(emailKey, 24 * 60 * 60 * 1000, EMAIL_DAILY_LIMIT, EMAIL_COOLDOWN_MS);
  if (!emailAllowed) return;
  if (ip) {
    const ipAllowed = await reserveRateLimit(`ip:${hash(ip)}`, 60 * 60 * 1000, IP_HOURLY_LIMIT);
    if (!ipAllowed) return;
  }
  const serviceAllowed = await reserveRateLimit("service", 60 * 1000, SERVICE_PER_MINUTE_LIMIT);
  if (!serviceAllowed) return;

  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  const existing = await findRecord(VERIFICATION_CLASS, { email });
  await saveRecord(VERIFICATION_CLASS, existing, {
    email,
    tokenHash: hash(token),
    expiresAt: now + VERIFICATION_TTL_MS,
    usedAt: null,
  });

  const verifyUrl = localeUrl(locale, `/reader/verify?token=${encodeURIComponent(token)}`);
  const message = await readerVerificationEmail(locale, emailDisplayName(email), verifyUrl);
  await sendTransactionalEmail({ to: email, ...message });
}

export async function consumeReaderVerificationToken(tokenInput: string) {
  const token = tokenInput.trim();
  if (!TOKEN_PATTERN.test(token)) return null;
  const tokenHash = hash(token);
  const record = await findRecord(VERIFICATION_CLASS, { tokenHash });
  const expiresAt = Number(record?.expiresAt);
  if (!record || record.usedAt || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) return null;
  const email = normaliseReaderEmail(textValue(record.email));
  if (!email) return null;
  await saveRecord(VERIFICATION_CLASS, record, {
    tokenHash: "",
    usedAt: Date.now(),
  });
  return email;
}
