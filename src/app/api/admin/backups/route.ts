import { isAdmin, isSameOriginRequest } from "@/lib/admin-auth";
import { getPublicBackupSettings } from "@/lib/backup-config";
import { MAX_BACKUP_ARCHIVE_BYTES } from "@/lib/backup-crypto";
import { backupName, cloudBackupFileName, createBackupArchive, listBackups, loadCloudBackup, restoreBackupArchive, uploadBackup } from "@/lib/backup-service";
import type { BackupListItem } from "@/lib/backup-types";

export const runtime = "nodejs";
export const maxDuration = 300;

type Provider = "drive" | "s3";

function provider(value: unknown): Provider | null {
  return value === "drive" || value === "s3" ? value : null;
}

export async function GET(request: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const { searchParams } = new URL(request.url);
    const source = provider(searchParams.get("provider"));
    const id = searchParams.get("id");
    if (source || id) {
      if (!source || !id) return Response.json({ error: "Choose a valid cloud backup." }, { status: 400 });
      const [bytes, name] = await Promise.all([loadCloudBackup(source, id), cloudBackupFileName(source, id)]);
      return new Response(new Uint8Array(bytes), {
        headers: {
          "Content-Type": "application/vnd.umpt.backup",
          "Content-Disposition": `attachment; filename="${name}"`,
          "Cache-Control": "no-store",
        },
      });
    }
    const settings = await getPublicBackupSettings();
    const providers: Provider[] = [];
    if (settings.driveConnected) providers.push("drive");
    if (settings.s3Configured) providers.push("s3");
    const results = await Promise.allSettled(providers.map((item) => listBackups(item)));
    const backups: BackupListItem[] = [];
    const warnings: string[] = [];
    results.forEach((result, index) => {
      if (result.status === "fulfilled") backups.push(...result.value);
      else warnings.push(`${providers[index]}: ${result.reason instanceof Error ? result.reason.message : "Unable to list backups."}`);
    });
    backups.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return Response.json({ backups, warnings });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to list backups." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
  if (!isSameOriginRequest(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }
  const requested = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>).provider : null;
  if (requested !== "download" && provider(requested) === null) return Response.json({ error: "Choose a valid backup destination." }, { status: 400 });

  try {
    const { archive, backupId, createdAt } = await createBackupArchive();
    if (requested === "download") {
      return new Response(new Uint8Array(archive), {
        headers: {
          "Content-Type": "application/vnd.umpt.backup",
          "Content-Disposition": `attachment; filename="${backupName(backupId, createdAt)}"`,
          "Cache-Control": "no-store",
        },
      });
    }
    return Response.json(await uploadBackup(requested as Provider, archive, backupId, createdAt), { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to create the backup." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
  if (!isSameOriginRequest(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BACKUP_ARCHIVE_BYTES + 1024 * 1024) return Response.json({ error: "The backup file exceeds the 250 MB limit." }, { status: 413 });

  try {
    let bytes: Buffer;
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return Response.json({ error: "Choose a backup file to restore." }, { status: 400 });
      if (file.size > MAX_BACKUP_ARCHIVE_BYTES) return Response.json({ error: "The backup file exceeds the 250 MB limit." }, { status: 413 });
      bytes = Buffer.from(await file.arrayBuffer());
    } else {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return Response.json({ error: "Invalid restore request." }, { status: 400 });
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) return Response.json({ error: "Invalid restore request." }, { status: 400 });
      const details = body as Record<string, unknown>;
      const source = provider(details.provider);
      if (!source || typeof details.id !== "string") return Response.json({ error: "Choose a valid cloud backup." }, { status: 400 });
      bytes = await loadCloudBackup(source, details.id);
    }
    return Response.json(await restoreBackupArchive(bytes));
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to restore the backup." }, { status: 503 });
  }
}
