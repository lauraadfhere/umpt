import { isAdmin, isSameOriginRequest } from "@/lib/admin-auth";
import { backupSettingsErrorMessage, getPublicBackupSettings, saveBackupCredentials } from "@/lib/backup-config";

export async function GET() {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
  try {
    return Response.json(await getPublicBackupSettings());
  } catch (error) {
    return Response.json({ error: backupSettingsErrorMessage(error) }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
  if (!isSameOriginRequest(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return Response.json({ error: "Invalid request body." }, { status: 400 });

  try {
    return Response.json(await saveBackupCredentials(body as Record<string, unknown>));
  } catch (error) {
    return Response.json({ error: backupSettingsErrorMessage(error) }, { status: 400 });
  }
}
