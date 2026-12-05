import { isAdmin, isSameOriginRequest } from "@/lib/admin-auth";
import { getSocialLinks, saveSocialLinks } from "@/lib/social-links";
import { normaliseSocialLinks } from "@/lib/social-config";

export async function GET() {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
  return Response.json(await getSocialLinks());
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

  const parsed = normaliseSocialLinks(body as Record<string, unknown>);
  if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });

  try {
    return Response.json(await saveSocialLinks(parsed));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save social links.";
    return Response.json({ error: message }, { status: 503 });
  }
}
