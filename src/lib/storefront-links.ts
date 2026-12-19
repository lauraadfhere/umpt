/** External storefront purchase links for Paper / Notebook product pages. */

export const STOREFRONT_PLATFORMS = [
  { id: "amazon", label: "Amazon", placeholder: "https://www.amazon.com/dp/…" },
  { id: "kobo", label: "Kobo", placeholder: "https://www.kobo.com/…" },
  { id: "lulu", label: "Lulu", placeholder: "https://www.lulu.com/shop/…" },
  { id: "googlePlay", label: "Google Play", placeholder: "https://play.google.com/store/books/…" },
  { id: "appleBooks", label: "Apple Books", placeholder: "https://books.apple.com/…" },
] as const;

export type StorefrontPlatformId = (typeof STOREFRONT_PLATFORMS)[number]["id"];

export type StorefrontLink = {
  platform: StorefrontPlatformId;
  url: string;
};

const PLATFORM_IDS = new Set<string>(STOREFRONT_PLATFORMS.map((entry) => entry.id));

export function isStorefrontPlatformId(value: string): value is StorefrontPlatformId {
  return PLATFORM_IDS.has(value);
}

export function storefrontLabel(platform: StorefrontPlatformId) {
  return STOREFRONT_PLATFORMS.find((entry) => entry.id === platform)?.label ?? platform;
}

export function storefrontPlaceholder(platform: StorefrontPlatformId) {
  return STOREFRONT_PLATFORMS.find((entry) => entry.id === platform)?.placeholder ?? "https://…";
}

function isSafeHttpUrl(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/** Domain checks for known storefronts; unknown hosts are still allowed if HTTPS. */
export function isSafeStorefrontUrl(platform: StorefrontPlatformId, value: string) {
  if (!value) return true;
  if (!isSafeHttpUrl(value)) return false;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return false;
    const host = url.hostname.toLowerCase();
    switch (platform) {
      case "amazon":
        // Primary buy slot historically accepted any store URL; keep HTTPS-only.
        return true;
      case "kobo":
        return host === "kobo.com" || host.endsWith(".kobo.com");
      case "lulu":
        return host === "lulu.com" || host.endsWith(".lulu.com");
      case "googlePlay":
        return host === "play.google.com" || host === "books.google.com" || host.endsWith(".google.com");
      case "appleBooks":
        return host === "books.apple.com" || host === "itunes.apple.com" || host.endsWith(".apple.com");
      default:
        return true;
    }
  } catch {
    return false;
  }
}

function normalizeLink(entry: unknown): StorefrontLink | null {
  if (!entry || typeof entry !== "object") return null;
  const record = entry as { platform?: unknown; url?: unknown };
  const platform = typeof record.platform === "string" ? record.platform.trim() : "";
  const url = typeof record.url === "string" ? record.url.trim() : "";
  if (!isStorefrontPlatformId(platform) || !url || !isSafeHttpUrl(url)) return null;
  return { platform, url: url.slice(0, 500) };
}

/** Read stored links, or rebuild from legacy buyUrl / koboUrl fields. */
export function parseStorefrontLinks(
  raw: unknown,
  legacy: { buyUrl?: string; amazonUrl?: string; koboUrl?: string } = {},
): StorefrontLink[] {
  const fromArray = Array.isArray(raw) ? raw.map(normalizeLink).filter((link): link is StorefrontLink => link !== null) : [];
  if (fromArray.length) {
    return dedupeByPlatform(fromArray);
  }

  const links: StorefrontLink[] = [];
  const amazon = (legacy.buyUrl || legacy.amazonUrl || "").trim();
  const kobo = (legacy.koboUrl || "").trim();
  if (amazon && isSafeHttpUrl(amazon)) links.push({ platform: "amazon", url: amazon.slice(0, 500) });
  if (kobo && isSafeHttpUrl(kobo)) links.push({ platform: "kobo", url: kobo.slice(0, 500) });
  return links;
}

export function storefrontLinksFromInput(raw: unknown): StorefrontLink[] {
  if (!Array.isArray(raw)) return [];
  return dedupeByPlatform(raw.map(normalizeLink).filter((link): link is StorefrontLink => link !== null));
}

function dedupeByPlatform(links: StorefrontLink[]): StorefrontLink[] {
  const seen = new Set<StorefrontPlatformId>();
  const result: StorefrontLink[] = [];
  for (const link of links) {
    if (seen.has(link.platform)) continue;
    seen.add(link.platform);
    result.push(link);
  }
  return result.slice(0, STOREFRONT_PLATFORMS.length);
}

export function primaryPurchaseUrl(links: StorefrontLink[], fallbackBuyUrl = "", fallbackKoboUrl = "") {
  const amazon = links.find((link) => link.platform === "amazon");
  if (amazon) return amazon.url;
  if (links[0]) return links[0].url;
  return fallbackBuyUrl.trim() || fallbackKoboUrl.trim() || "";
}

export function legacyBuyUrlFromLinks(links: StorefrontLink[]) {
  return links.find((link) => link.platform === "amazon")?.url || links[0]?.url || "";
}

export function legacyKoboUrlFromLinks(links: StorefrontLink[]) {
  return links.find((link) => link.platform === "kobo")?.url || "";
}
