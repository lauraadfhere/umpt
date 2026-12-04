import { getReaderSession } from "@/lib/reader-auth";
import { getReaderProfileForEmail, saveReaderProfile } from "@/lib/reader-profile";

export async function GET() {
  const session = await getReaderSession();
  if (!session) return Response.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const profile = await getReaderProfileForEmail(session.email);
    return Response.json({ profile }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load your profile.";
    return Response.json({ error: message }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  const session = await getReaderSession();
  if (!session) return Response.json({ error: "Unauthorized." }, { status: 401 });

  let input: Record<string, unknown>;
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return Response.json({ error: "Invalid request body." }, { status: 400 });
    }
    input = body as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    const profile = await saveReaderProfile(session.email, input, session.displayName);
    return Response.json({ profile }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save your profile.";
    return Response.json({ error: message }, { status: 400 });
  }
}
