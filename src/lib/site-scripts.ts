// Server-only: custom script snippets (AdSense, analytics…) injected into every page.
// Stored in Parse (SiteSettings, key "custom-scripts"). Admin-only input — snippets
// render verbatim, so only trusted code should be pasted.
import { unstable_cache } from "next/cache";
import { config, textValue, writeHeaders, type ParseRecord } from "@/lib/parse";

const SETTINGS_CLASS = "SiteSettings";
const SETTINGS_KEY = "custom-scripts";
const MAX_CODE_LENGTH = 20_000;

export type SiteScripts = {
  /** Rendered inside <head> on every page (e.g. AdSense loader tag). */
  headCode: string;
  /** Rendered just before </body> on every page. */
  bodyCode: string;
};

const EMPTY: SiteScripts = { headCode: "", bodyCode: "" };

async function findRecord(): Promise<ParseRecord | null> {
  try {
    const { url } = config();
    const parameters = new URLSearchParams({ where: JSON.stringify({ key: SETTINGS_KEY }), limit: "1" });
    const response = await fetch(`${url}/classes/${SETTINGS_CLASS}?${parameters}`, { headers: writeHeaders(), cache: "no-store" });
    const body = (await response.json().catch(() => ({}))) as { results?: ParseRecord[] };
    if (!response.ok) return null;
    return body.results?.[0] ?? null;
  } catch {
    return null;
  }
}

async function loadScripts(): Promise<SiteScripts> {
  const record = await findRecord();
  if (!record) return EMPTY;
  return {
    headCode: textValue(record.headCode).slice(0, MAX_CODE_LENGTH),
    bodyCode: textValue(record.bodyCode).slice(0, MAX_CODE_LENGTH),
  };
}

export const getSiteScripts = unstable_cache(loadScripts, ["site-scripts"], {
  revalidate: 60,
  tags: ["site-scripts"],
});

export const getSiteScriptsUncached = loadScripts;

export async function saveSiteScripts(input: SiteScripts): Promise<SiteScripts> {
  const scripts: SiteScripts = {
    headCode: (typeof input.headCode === "string" ? input.headCode : "").slice(0, MAX_CODE_LENGTH),
    bodyCode: (typeof input.bodyCode === "string" ? input.bodyCode : "").slice(0, MAX_CODE_LENGTH),
  };
  const { url } = config();
  const existing = await findRecord();
  const response = await fetch(existing ? `${url}/classes/${SETTINGS_CLASS}/${existing.objectId}` : `${url}/classes/${SETTINGS_CLASS}`, {
    method: existing ? "PUT" : "POST",
    headers: writeHeaders(),
    body: JSON.stringify({ key: SETTINGS_KEY, ...scripts }),
    cache: "no-store",
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `Parse returned ${response.status}.`);
  }
  return scripts;
}
