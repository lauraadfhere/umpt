import { revalidateTag } from "next/cache";
import { isAdmin, isSameOriginRequest } from "@/lib/admin-auth";
import { getSiteScriptsUncached, saveSiteScripts } from "@/lib/site-scripts";

export async function GET() {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const scripts = await getSiteScriptsUncached();
    return Response.json({ scripts }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load the scripts.";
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
  const input = body as { headCode?: unknown; bodyCode?: unknown };
  try {
    const scripts = await saveSiteScripts({
      headCode: typeof input.headCode === "string" ? input.headCode : "",
      bodyCode: typeof input.bodyCode === "string" ? input.bodyCode : "",
    });
    revalidateTag("site-scripts", "max");
    return Response.json({ scripts });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save the scripts.";
    return Response.json({ error: message }, { status: 503 });
  }
}
