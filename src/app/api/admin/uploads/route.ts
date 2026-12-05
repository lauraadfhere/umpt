import { uploadParseFile, uploadParseFileBody } from "@/lib/parse";
import { isAdmin, isSameOriginRequest } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "image/x-icon": "ico",
  "image/vnd.microsoft.icon": "ico",
};
const VIDEO_EXTENSIONS: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

function parseContentLength(value: string | null) {
  if (!value) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

export async function POST(request: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
  if (!isSameOriginRequest(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });

  const type = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const extension = IMAGE_EXTENSIONS[type] ?? VIDEO_EXTENSIONS[type];
  if (!extension) return Response.json({ error: "Upload a JPG, PNG, WebP, GIF, SVG or ICO image, or an MP4, WebM or MOV video." }, { status: 400 });
  const isVideo = Boolean(VIDEO_EXTENSIONS[type]);
  const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  const maxLabel = isVideo ? "50 MB" : "5 MB";

  const length = parseContentLength(request.headers.get("content-length"));
  if (length === 0) return Response.json({ error: "The file is empty." }, { status: 400 });
  if (length !== null && length > maxBytes) return Response.json({ error: `Keep the ${isVideo ? "video" : "image"} under ${maxLabel}.` }, { status: 413 });

  const name = `umpt-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${extension}`;

  try {
    if (request.body && length !== null) {
      const url = await uploadParseFileBody(name, type, request.body, length);
      return Response.json({ url }, { status: 201 });
    }

    const bytes = await request.arrayBuffer();
    if (bytes.byteLength === 0) return Response.json({ error: "The file is empty." }, { status: 400 });
    if (bytes.byteLength > maxBytes) return Response.json({ error: `Keep the ${isVideo ? "video" : "image"} under ${maxLabel}.` }, { status: 413 });
    const url = await uploadParseFile(name, type, bytes);
    return Response.json({ url }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to upload the image.";
    const status = message.includes("timeout") || message.includes("Timeout") ? 504 : 503;
    return Response.json({ error: message }, { status });
  }
}