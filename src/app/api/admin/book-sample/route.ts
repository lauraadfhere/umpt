import { isAdmin, isSameOriginRequest } from "@/lib/admin-auth";
import { buildEpubSample, buildPdfSample } from "@/lib/book-sample";
import { uploadParseFile } from "@/lib/parse";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_BYTES = 25 * 1024 * 1024;

export async function POST(request: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
  if (!isSameOriginRequest(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });

  const type = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const fileName = decodeURIComponent(request.headers.get("x-file-name") ?? "").toLowerCase();
  const isPdf = type === "application/pdf" || fileName.endsWith(".pdf");
  const isEpub = type === "application/epub+zip" || fileName.endsWith(".epub");
  if (!isPdf && !isEpub) return Response.json({ error: "Upload a PDF or EPUB file." }, { status: 400 });

  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.byteLength) return Response.json({ error: "The file is empty." }, { status: 400 });
  if (bytes.byteLength > MAX_BYTES) return Response.json({ error: "Keep the file under 25 MB." }, { status: 413 });

  try {
    if (isPdf) {
      const sample = await buildPdfSample(bytes);
      const fileUrl = await uploadParseFile(
        `umpt-sample-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.pdf`,
        "application/pdf",
        sample.fileBytes as ArrayBuffer,
      );
      return Response.json({ format: "pdf", fileUrl, units: sample.units, totalUnits: sample.totalUnits }, { status: 201 });
    }
    const sample = await buildEpubSample(bytes);
    return Response.json(
      { format: "epub", html: sample.previewHtml, units: sample.units, totalUnits: sample.totalUnits },
      { status: 201 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to build the sample.";
    return Response.json({ error: message }, { status: 422 });
  }
}
