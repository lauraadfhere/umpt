import { getReaderSession, normaliseReaderEmail, endReaderSession } from "@/lib/reader-auth";
import { requestReaderEmailVerification } from "@/lib/reader-email-verification";

export async function GET() {
  const session = await getReaderSession();
  return Response.json({ session }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  let body: { email?: unknown; locale?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }
  const email = typeof body.email === "string" ? normaliseReaderEmail(body.email) : null;
  if (!email) return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  try {
    await requestReaderEmailVerification(email, body.locale, request);
    return Response.json({ verificationSent: true }, { status: 202 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to send a verification email.";
    return Response.json({ error: message }, { status: 503 });
  }
}

export async function DELETE() {
  await endReaderSession();
  return new Response(null, { status: 204 });
}