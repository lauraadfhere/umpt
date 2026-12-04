import { randomBytes } from "node:crypto";
import { config, textValue, writeHeaders, type ParseRecord } from "@/lib/parse";
import { normaliseReaderProfile, type ReaderProfile, type ReaderProfileInput } from "@/lib/reader-profile-config";

const PROFILE_CLASS = "ReaderProfile";
const PROFILE_SLUG = /^reader-[a-f0-9]{24}$/;

type ParseResponse = { results?: ParseRecord[]; error?: string; code?: number };

async function findProfiles(where: Record<string, unknown>, limit = 1): Promise<ParseRecord[]> {
  const { url } = config();
  const parameters = new URLSearchParams({ where: JSON.stringify(where), limit: String(limit) });
  const response = await fetch(`${url}/classes/${PROFILE_CLASS}?${parameters}`, {
    headers: writeHeaders(),
    cache: "no-store",
  });
  const body = (await response.json().catch(() => ({}))) as ParseResponse;
  if (!response.ok) {
    if (body.code === 101) return [];
    throw new Error(body.error || `Parse returned ${response.status}.`);
  }
  return body.results ?? [];
}

function publicProfile(record: ParseRecord): ReaderProfile {
  return {
    slug: textValue(record.slug),
    displayName: textValue(record.displayName) || "Reader",
    bio: textValue(record.bio).slice(0, 800),
  };
}

export async function getReaderProfileForEmail(email: string): Promise<ReaderProfile | null> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) return null;
  const [record] = await findProfiles({ email: normalizedEmail });
  if (!record || !PROFILE_SLUG.test(textValue(record.slug))) return null;
  return publicProfile(record);
}

export async function getPublicReaderProfile(slug: string): Promise<ReaderProfile | null> {
  if (!PROFILE_SLUG.test(slug)) return null;
  const [record] = await findProfiles({ slug });
  if (!record) return null;
  return publicProfile(record);
}

export async function getReaderProfileSlugsByEmail(emails: string[]): Promise<Map<string, string>> {
  const normalizedEmails = [...new Set(emails.map((email) => email.trim().toLowerCase()).filter(Boolean))].slice(0, 100);
  if (normalizedEmails.length === 0) return new Map();
  const records = await findProfiles({ email: { $in: normalizedEmails } }, 100);
  return new Map(
    records
      .map((record) => [textValue(record.email).toLowerCase(), textValue(record.slug)] as const)
      .filter(([email, slug]) => email && PROFILE_SLUG.test(slug)),
  );
}

export async function saveReaderProfile(email: string, input: Record<string, unknown>, fallbackName: string): Promise<ReaderProfile> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) throw new Error("A reader session is required.");
  const normalized: ReaderProfileInput | { error: string } = normaliseReaderProfile(input, fallbackName);
  if ("error" in normalized) throw new Error(normalized.error);

  const [existing] = await findProfiles({ email: normalizedEmail });
  const slug = existing && PROFILE_SLUG.test(textValue(existing.slug))
    ? textValue(existing.slug)
    : `reader-${randomBytes(12).toString("hex")}`;
  const { url } = config();
  const endpoint = existing?.objectId
    ? `${url}/classes/${PROFILE_CLASS}/${existing.objectId}`
    : `${url}/classes/${PROFILE_CLASS}`;
  const response = await fetch(endpoint, {
    method: existing?.objectId ? "PUT" : "POST",
    headers: writeHeaders(),
    body: JSON.stringify({ email: normalizedEmail, slug, ...normalized }),
    cache: "no-store",
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(body.error || `Parse returned ${response.status}.`);
  return { slug, ...normalized };
}
