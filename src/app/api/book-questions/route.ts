import { createBookQuestion, getApprovedBookQuestions, readBookQuestionInput } from "@/lib/book-questions";
import { isSameOriginRequest } from "@/lib/admin-auth";
import { getBookBySlug } from "@/lib/catalog";
import { getReaderSession, normaliseReaderEmail } from "@/lib/reader-auth";
import { requestReaderEmailVerification } from "@/lib/reader-email-verification";

export async function GET(request: Request) {
  const bookSlug = new URL(request.url).searchParams.get("bookSlug")?.trim() ?? "";
  if (!bookSlug || bookSlug.length > 120) return Response.json({ error: "A book slug is required." }, { status: 400 });
  try {
    const questions = await getApprovedBookQuestions(bookSlug);
    return Response.json({ questions }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load book questions.";
    return Response.json({ error: message }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = readBookQuestionInput(body);
  if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });
  if (!(await getBookBySlug(parsed.bookSlug))) return Response.json({ error: "Book not found." }, { status: 404 });

  const session = await getReaderSession();
  const email = session?.email ?? normaliseReaderEmail(parsed.email);
  if (!email) return Response.json({ error: "Enter your email to ask a question." }, { status: 400 });

  if (!session) {
    try {
      await requestReaderEmailVerification(email, parsed.locale, request);
      return Response.json({ verificationRequired: true }, { status: 202 });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to send a verification email.";
      return Response.json({ error: message }, { status: 503 });
    }
  }

  try {
    const result = await createBookQuestion({
      ...parsed,
      name: parsed.name || session.displayName || email.split("@")[0] || "Reader",
      email,
    });
    return Response.json(result, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save the question.";
    return Response.json({ error: message }, { status: 503 });
  }
}
