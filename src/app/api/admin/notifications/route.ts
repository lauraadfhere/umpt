import { revalidateTag } from "next/cache";
import { isAdmin, isSameOriginRequest } from "@/lib/admin-auth";
import { getPersonalRepliesEmailUncached, savePersonalRepliesEmail } from "@/lib/notifications";

export async function GET() {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const email = await getPersonalRepliesEmailUncached();
    return Response.json({ email }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load the setting.";
    return Response.json({ error: message }, { status: 503 });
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
  const email = typeof (body as { email?: unknown })?.email === "string" ? (body as { email: string }).email : "";
  try {
    const saved = await savePersonalRepliesEmail(email);
    revalidateTag("notifications", "max");
    return Response.json({ email: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save the email.";
    return Response.json({ error: message }, { status: 400 });
  }
}
