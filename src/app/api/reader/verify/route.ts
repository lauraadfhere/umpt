import { startVerifiedReaderSession } from "@/lib/reader-auth";
import { consumeReaderVerificationToken } from "@/lib/reader-email-verification";

export async function POST(request: Request) {
  let body: { token?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const token = typeof body.token === "string" ? body.token : "";
  try {
    const email = await consumeReaderVerificationToken(token);
    if (!email) return Response.json({ error: "This verification link is invalid, expired, or already used." }, { status: 400 });
    await startVerifiedReaderSession(email);
    return Response.json({ verified: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to verify this email address.";
    return Response.json({ error: message }, { status: 503 });
  }
}
