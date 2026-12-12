// Server-only: truncates uploaded books into short public samples.
// PDFs keep only their first pages; EPUBs keep only their first spine sections
// rendered to sanitized HTML. The full file never becomes publicly reachable.
import { PDFDocument } from "pdf-lib";
import JSZip from "jszip";
import { sanitizeRichText } from "@/lib/richtext";

export const SAMPLE_MAX_PAGES = 10;
export const SAMPLE_FORMATS = ["pdf", "epub"] as const;
export type BookSampleFormat = (typeof SAMPLE_FORMATS)[number];

const EPUB_PREVIEW_MAX_CHARS = 60_000;

export type BookSampleResult = {
  format: BookSampleFormat;
  units: number;
  totalUnits: number;
  fileBytes?: ArrayBuffer;
  previewHtml?: string;
};

export async function buildPdfSample(bytes: Uint8Array): Promise<BookSampleResult> {
  const source = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const totalUnits = source.getPageCount();
  if (!totalUnits) throw new Error("This PDF has no pages.");
  const units = Math.min(SAMPLE_MAX_PAGES, totalUnits);
  const doc = await PDFDocument.create();
  const pages = await doc.copyPages(source, Array.from({ length: units }, (_, index) => index));
  for (const page of pages) doc.addPage(page);
  const saved = await doc.save();
  return { format: "pdf", units, totalUnits, fileBytes: saved.slice().buffer as ArrayBuffer };
}

function attr(tag: string, name: string) {
  return (
    tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? tag.match(new RegExp(`\\b${name}='([^']*)'`))?.[1] ?? ""
  );
}

export async function buildEpubSample(bytes: Uint8Array): Promise<BookSampleResult> {
  const zip = await JSZip.loadAsync(bytes);
  const container = await zip.file("META-INF/container.xml")?.async("text");
  const opfPath = container ? attr(container.match(/<rootfile\b[^>]*>/i)?.[0] ?? "", "full-path") : "";
  const opf = opfPath ? await zip.file(opfPath)?.async("text") : undefined;
  if (!opf || !opfPath) throw new Error("This EPUB file could not be read.");

  const opfDir = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1) : "";
  const manifest = new Map<string, string>();
  for (const match of opf.matchAll(/<item\b[^>]*>/gi)) {
    const id = attr(match[0], "id");
    const href = attr(match[0], "href");
    const media = attr(match[0], "media-type");
    if (id && href && (media === "application/xhtml+xml" || media === "text/html")) {
      try {
        manifest.set(id, opfDir + decodeURIComponent(href));
      } catch {
        manifest.set(id, opfDir + href);
      }
    }
  }

  const spine = [...opf.matchAll(/<itemref\b[^>]*>/gi)].map((item) => attr(item[0], "idref")).filter(Boolean);
  const htmlParts: string[] = [];
  let units = 0;
  for (const idref of spine.slice(0, SAMPLE_MAX_PAGES)) {
    const path = manifest.get(idref);
    if (!path) continue;
    const text = await zip.file(path)?.async("text");
    if (!text) continue;
    htmlParts.push(text.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? text);
    units += 1;
    if (htmlParts.join("").length > EPUB_PREVIEW_MAX_CHARS) break;
  }
  if (!units) throw new Error("This EPUB has no readable sections.");

  const previewHtml = sanitizeRichText(htmlParts.join("<hr/>")).html.slice(0, EPUB_PREVIEW_MAX_CHARS);
  return { format: "epub", units, totalUnits: spine.length, previewHtml };
}
