/** Public post / article body font size (px). */
export const DEFAULT_CONTENT_FONT_SIZE = 19;
export const MIN_CONTENT_FONT_SIZE = 16;
export const MAX_CONTENT_FONT_SIZE = 22;

export const CONTENT_FONT_SIZE_OPTIONS = [16, 17, 18, 19, 20, 21, 22] as const;

export type ContentFontSize = (typeof CONTENT_FONT_SIZE_OPTIONS)[number];

export function clampContentFontSize(value: unknown): ContentFontSize {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value.trim()) : NaN;
  if (!Number.isFinite(n)) return DEFAULT_CONTENT_FONT_SIZE;
  const rounded = Math.round(n);
  if (rounded < MIN_CONTENT_FONT_SIZE) return MIN_CONTENT_FONT_SIZE;
  if (rounded > MAX_CONTENT_FONT_SIZE) return MAX_CONTENT_FONT_SIZE;
  return rounded as ContentFontSize;
}
