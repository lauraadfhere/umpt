import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

const CODE_CHARACTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;
const TOKEN_LIFETIME_MS = 5 * 60 * 1000;

export type HumanCheckScope = "contact" | "comment" | "question";

function signingSecret() {
  return process.env.HUMAN_CHECK_SECRET || process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || process.env.PARSE_REST_KEY || "";
}

function sign(value: string) {
  return createHmac("sha256", signingSecret()).update(value).digest("base64url");
}

function matches(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function answerDigest(scope: HumanCheckScope, expires: string, nonce: string, answer: string) {
  return createHmac("sha256", signingSecret()).update(`${scope}:${expires}:${nonce}:${answer}`).digest("base64url");
}

export function isHumanCheckConfigured() {
  return Boolean(signingSecret());
}

export function createHumanCheck(scope: HumanCheckScope) {
  if (!isHumanCheckConfigured()) throw new Error("Human verification is not configured.");

  const answer = Array.from({ length: CODE_LENGTH }, () => CODE_CHARACTERS[randomInt(CODE_CHARACTERS.length)]).join("");
  const expires = String(Date.now() + TOKEN_LIFETIME_MS);
  const nonce = randomBytes(18).toString("base64url");
  const digest = answerDigest(scope, expires, nonce, answer);
  const payload = `${scope}.${expires}.${nonce}.${digest}`;

  return {
    challenge: answer,
    token: `${payload}.${sign(payload)}`,
  };
}

export function verifyHumanCheck(token: unknown, answer: unknown, scope: HumanCheckScope) {
  if (typeof token !== "string" || typeof answer !== "string" || !signingSecret()) return false;
  const [tokenScope, expires, nonce, digest, signature, ...extra] = token.split(".");
  if (
    extra.length > 0 ||
    tokenScope !== scope ||
    !expires ||
    !/^\d{13}$/.test(expires) ||
    !nonce ||
    !digest ||
    !signature ||
    Number(expires) <= Date.now() ||
    Number(expires) > Date.now() + TOKEN_LIFETIME_MS + 5_000
  ) {
    return false;
  }

  const payload = `${tokenScope}.${expires}.${nonce}.${digest}`;
  if (!matches(signature, sign(payload))) return false;

  const normalizedAnswer = answer.trim().toUpperCase();
  if (!new RegExp(`^[A-Z0-9]{${CODE_LENGTH}}$`).test(normalizedAnswer)) return false;
  return matches(digest, answerDigest(scope, expires, nonce, normalizedAnswer));
}
