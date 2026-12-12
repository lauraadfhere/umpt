// Shared helper: splits stored EPUB preview HTML into per-section reader pages.
import { sanitizeRichText } from "@/lib/richtext";

export function splitSamplePages(sampleHtml: string): string[] {
  if (!sampleHtml) return [];
  return sanitizeRichText(sampleHtml)
    .html.split(/<hr\s*\/?>/i)
    .map((part) => part.trim())
    .filter(Boolean);
}
