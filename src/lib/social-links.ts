// Server-only: reads PARSE_* keys. Never import from a Client Component.
import { cache } from "react";
import { config, query, writeHeaders, type ParseRecord } from "@/lib/parse";
import { DEFAULT_SOCIAL_LINKS, normaliseSocialLinks, type SocialLinks } from "@/lib/social-config";

const SOCIAL_CLASS = "SiteSocialLinks";
const SOCIAL_KEY = "primary";

async function findRecord(): Promise<ParseRecord | null> {
  try {
    const rows = await query(SOCIAL_CLASS, new URLSearchParams({ where: JSON.stringify({ key: SOCIAL_KEY }), limit: "1" }));
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

function fromRecord(record: ParseRecord): SocialLinks {
  const result = normaliseSocialLinks(record as Partial<Record<keyof SocialLinks, unknown>>);
  return "error" in result ? DEFAULT_SOCIAL_LINKS : result;
}

export const getSocialLinks = cache(async (): Promise<SocialLinks> => {
  try {
    const record = await findRecord();
    return record ? fromRecord(record) : DEFAULT_SOCIAL_LINKS;
  } catch {
    return DEFAULT_SOCIAL_LINKS;
  }
});

export async function saveSocialLinks(links: SocialLinks): Promise<SocialLinks> {
  const { url } = config();
  const existing = await findRecord();
  const endpoint = existing ? `${url}/classes/${SOCIAL_CLASS}/${existing.objectId}` : `${url}/classes/${SOCIAL_CLASS}`;
  const response = await fetch(endpoint, {
    method: existing ? "PUT" : "POST",
    headers: writeHeaders(),
    body: JSON.stringify({ key: SOCIAL_KEY, ...links }),
    cache: "no-store",
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(body.error || `Parse returned ${response.status}.`);
  return links;
}
