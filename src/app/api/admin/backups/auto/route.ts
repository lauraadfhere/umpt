import { timingSafeEqual } from "node:crypto";
import { isAdmin, isSameOriginRequest } from "@/lib/admin-auth";
import { getBackupSchedule } from "@/lib/backup-config";
import { runScheduledBackup } from "@/lib/backup-service";

export const runtime = "nodejs";
export const maxDuration = 300;

const DAY_MS = 24 * 60 * 60 * 1000;

function authorizedByCron(request: Request) {
  const secret = (process.env.BACKUP_CRON_SECRET ?? "").trim();
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!secret || token.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(token), Buffer.from(secret));
}

export async function POST(request: Request) {
  const viaCron = authorizedByCron(request);
  if (!viaCron) {
    if (!(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
    if (!isSameOriginRequest(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });
  }

  try {
    const schedule = await getBackupSchedule();
    if (viaCron) {
      if (!schedule.enabled) return Response.json({ skipped: "Automatic backups are disabled." });
      const interval = (schedule.frequency === "weekly" ? 7 : 1) * DAY_MS;
      const lastRun = Date.parse(schedule.lastAutoBackupAt || "") || 0;
      if (lastRun && Date.now() - lastRun < interval - 5 * 60_000) {
        return Response.json({ skipped: "Backup not due yet.", lastAutoBackupAt: schedule.lastAutoBackupAt });
      }
    }
    return Response.json(await runScheduledBackup(), { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to run the scheduled backup." }, { status: 503 });
  }
}
