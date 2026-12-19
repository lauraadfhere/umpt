import { ensureHttpsUrl, fileUrl, textValue, type ParseRecord } from "@/lib/parse";
import {
  legacyBuyUrlFromLinks,
  legacyKoboUrlFromLinks,
  parseStorefrontLinks,
  storefrontLinksFromInput,
  type StorefrontLink,
} from "@/lib/storefront-links";

/** Extended product metadata for the book detail page. */
export type BookDetails = {
  isbn: string;
  /** Longer blurb (falls back to excerpt when empty). */
  description: string;
  pageCount: string;
  readingAge: string;
  language: string;
  format: string;
  category: string;
  publishedAt: string;
  publisher: string;
  sampleUrl: string;
  price: string;
  koboUrl?: string;
  /** Multi-store purchase links (Amazon, Kobo, Lulu, Google Play, Apple Books). */
  storefrontLinks: StorefrontLink[];
  /** "Look inside" gallery image URLs, in display order. */
  interiorImages: string[];
  /** Uploaded free-preview format: "" | "pdf" | "epub". */
  sampleFormat: string;
  /** Truncated preview PDF (first pages only). */
  sampleFileUrl: string;
  /** Sanitized EPUB preview HTML (first sections only). */
  sampleHtml: string;
  /** How many pages/sections the preview contains. */
  sampleUnits: string;
};

export const EMPTY_BOOK_DETAILS: BookDetails = {
  isbn: "",
  description: "",
  pageCount: "",
  readingAge: "",
  language: "English",
  format: "",
  category: "",
  publishedAt: "",
  publisher: "",
  sampleUrl: "",
  price: "",
  storefrontLinks: [],
  interiorImages: [],
  sampleFormat: "",
  sampleFileUrl: "",
  sampleHtml: "",
  sampleUnits: "",
};

export const MAX_INTERIOR_IMAGES = 24;

export type BookSeedExtended = {
  title: string;
  slug: string;
  authors: string[];
  year: string;
  excerpt: string;
  cover: string;
  buyUrl: string;
  isNew: boolean;
} & BookDetails;

export function parseBookDetails(record: ParseRecord, excerptFallback: string): BookDetails {
  const description = textValue(record.description) || textValue(record.longDescription) || excerptFallback;
  const buyUrl = textValue(record.buyUrl) || textValue(record.amazonUrl) || textValue(record.storeUrl);
  const koboUrl = textValue(record.koboUrl);
  const storefrontLinks = parseStorefrontLinks(record.storefrontLinks, { buyUrl, amazonUrl: buyUrl, koboUrl });
  const resolvedKobo = legacyKoboUrlFromLinks(storefrontLinks) || (isSafeKoboPurchaseUrl(koboUrl) ? koboUrl : "");
  return {
    isbn: textValue(record.isbn) || textValue(record.ISBN),
    description,
    pageCount: textValue(record.pageCount) || textValue(record.pages),
    readingAge: textValue(record.readingAge) || textValue(record.reading_age),
    language: textValue(record.language) || textValue(record.bookLanguage) || "English",
    format: textValue(record.format) || textValue(record.bookFormat),
    category: textValue(record.category) || textValue(record.genre),
    publishedAt: textValue(record.publishedAt) || textValue(record.publicationDate),
    publisher: textValue(record.publisher),
    sampleUrl: textValue(record.sampleUrl) || textValue(record.readSampleUrl),
    price: textValue(record.price) || textValue(record.displayPrice),
    koboUrl: resolvedKobo,
    storefrontLinks,
    interiorImages: (Array.isArray(record.interiorImages) ? record.interiorImages : [])
      .map((entry) => fileUrl(entry) || ensureHttpsUrl(textValue(entry)))
      .filter(Boolean)
      .slice(0, MAX_INTERIOR_IMAGES),
    sampleFormat: textValue(record.sampleFormat) === "pdf" || textValue(record.sampleFormat) === "epub" ? textValue(record.sampleFormat) : "",
    sampleFileUrl: ensureHttpsUrl(textValue(record.sampleFileUrl)),
    sampleHtml: textValue(record.sampleHtml),
    sampleUnits: textValue(record.sampleUnits),
  };
}

export function isSafeKoboPurchaseUrl(value: string) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === "kobo.com" || url.hostname.endsWith(".kobo.com")) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function detailsFromInput(raw: Record<string, unknown>, excerpt: string): BookDetails {
  const pick = (key: keyof BookDetails) => (typeof raw[key] === "string" ? raw[key].trim() : "");
  const rawDescription = pick("description");
  const descriptionEmpty = !rawDescription.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
  const legacyBuy = typeof raw.buyUrl === "string" ? raw.buyUrl.trim() : typeof raw.amazonUrl === "string" ? raw.amazonUrl.trim() : "";
  const legacyKobo = pick("koboUrl");
  const storefrontLinks =
    Array.isArray(raw.storefrontLinks) && raw.storefrontLinks.length
      ? storefrontLinksFromInput(raw.storefrontLinks)
      : parseStorefrontLinks(undefined, { buyUrl: legacyBuy, koboUrl: legacyKobo });
  return {
    isbn: pick("isbn").slice(0, 32),
    description: (descriptionEmpty ? excerpt : rawDescription).slice(0, 12000),
    pageCount: pick("pageCount").slice(0, 12),
    readingAge: pick("readingAge").slice(0, 40),
    language: pick("language").slice(0, 40) || "English",
    format: pick("format").slice(0, 80),
    category: pick("category").slice(0, 120),
    publishedAt: pick("publishedAt").slice(0, 32),
    publisher: pick("publisher").slice(0, 120),
    sampleUrl: pick("sampleUrl").slice(0, 500),
    price: pick("price").slice(0, 32),
    koboUrl: legacyKoboUrlFromLinks(storefrontLinks) || legacyKobo.slice(0, 500),
    storefrontLinks,
    interiorImages: Array.isArray(raw.interiorImages)
      ? [...new Set(raw.interiorImages.map((entry) => (typeof entry === "string" ? entry.trim() : "")).filter(Boolean))].slice(0, MAX_INTERIOR_IMAGES)
      : [],
    sampleFormat: pick("sampleFormat") === "pdf" || pick("sampleFormat") === "epub" ? pick("sampleFormat") : "",
    sampleFileUrl: ensureHttpsUrl(pick("sampleFileUrl").slice(0, 500)),
    sampleHtml: pick("sampleHtml").slice(0, 80000),
    sampleUnits: pick("sampleUnits").slice(0, 12),
  };
}

export function detailsToParse(details: BookDetails) {
  const buyUrl = legacyBuyUrlFromLinks(details.storefrontLinks);
  const koboUrl = legacyKoboUrlFromLinks(details.storefrontLinks) || details.koboUrl || "";
  return {
    isbn: details.isbn || undefined,
    description: details.description || undefined,
    longDescription: details.description || undefined,
    pageCount: details.pageCount || undefined,
    readingAge: details.readingAge || undefined,
    language: details.language || undefined,
    format: details.format || undefined,
    category: details.category || undefined,
    publishedAt: details.publishedAt || undefined,
    publisher: details.publisher || undefined,
    sampleUrl: details.sampleUrl || undefined,
    price: details.price || undefined,
    koboUrl: koboUrl || undefined,
    storefrontLinks: details.storefrontLinks,
    buyUrl: buyUrl || undefined,
    amazonUrl: buyUrl || undefined,
    interiorImages: details.interiorImages,
    sampleFormat: details.sampleFormat || undefined,
    sampleFileUrl: details.sampleFileUrl || undefined,
    sampleHtml: details.sampleHtml || undefined,
    sampleUnits: details.sampleUnits || undefined,
  };
}