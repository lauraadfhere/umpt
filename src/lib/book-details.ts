import { fileUrl, textValue, type ParseRecord } from "@/lib/parse";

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
  const koboUrl = textValue(record.koboUrl);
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
    koboUrl: isSafeKoboPurchaseUrl(koboUrl) ? koboUrl : "",
    interiorImages: (Array.isArray(record.interiorImages) ? record.interiorImages : [])
      .map((entry) => fileUrl(entry) || textValue(entry))
      .filter(Boolean)
      .slice(0, MAX_INTERIOR_IMAGES),
    sampleFormat: textValue(record.sampleFormat) === "pdf" || textValue(record.sampleFormat) === "epub" ? textValue(record.sampleFormat) : "",
    sampleFileUrl: textValue(record.sampleFileUrl),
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
    koboUrl: pick("koboUrl").slice(0, 500),
    interiorImages: Array.isArray(raw.interiorImages)
      ? [...new Set(raw.interiorImages.map((entry) => (typeof entry === "string" ? entry.trim() : "")).filter(Boolean))].slice(0, MAX_INTERIOR_IMAGES)
      : [],
    sampleFormat: pick("sampleFormat") === "pdf" || pick("sampleFormat") === "epub" ? pick("sampleFormat") : "",
    sampleFileUrl: pick("sampleFileUrl").slice(0, 500),
    sampleHtml: pick("sampleHtml").slice(0, 80000),
    sampleUnits: pick("sampleUnits").slice(0, 12),
  };
}

export function detailsToParse(details: BookDetails) {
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
    koboUrl: details.koboUrl || undefined,
    interiorImages: details.interiorImages,
    sampleFormat: details.sampleFormat || undefined,
    sampleFileUrl: details.sampleFileUrl || undefined,
    sampleHtml: details.sampleHtml || undefined,
    sampleUnits: details.sampleUnits || undefined,
  };
}