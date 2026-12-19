import { createVisitorQuestion, getApprovedQuestions, readQuestionInput } from "@/lib/questions";
import { getReaderSession, normaliseReaderEmail } from "@/lib/reader-auth";
import { requestReaderEmailVerification } from "@/lib/reader-email-verification";
import { verifyHumanCheck } from "@/lib/human-check";
import { getPublicSiteUrl } from "@/lib/branded-email";
import { notifyPersonalReplies } from "@/lib/notifications";
import { sanitizeRichText } from "@/lib/richtext";

export async function GET() {
  try {
    const questions = await getApprovedQuestions();
    return Response.json({ questions }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load questions.";
    return Response.json({ error: message }, { status: 503 });
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  // A verified reader session already proves a human — only ask for the check once.
  const session = await getReaderSession();
  const { humanCheckToken, humanCheckAnswer } = body && typeof body === "object" ? (body as { humanCheckToken?: unknown; humanCheckAnswer?: unknown }) : {};
  if (!session && !verifyHumanCheck(humanCheckToken, humanCheckAnswer, "question")) {
    return Response.json({ error: "HUMAN_CHECK_INVALID" }, { status: 400 });
  }

  const parsed = readQuestionInput(body);
  if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });
  const input = body as { email?: unknown; locale?: unknown };
  const emailInput = typeof input.email === "string" ? input.email.trim() : "";
  const email = session?.email ?? normaliseReaderEmail(emailInput);
  if (!email) {
    return Response.json({ error: "Enter your email to ask a question." }, { status: 400 });
  }

  if (!session) {
    try {
      await requestReaderEmailVerification(email, parsed.input.locale, request);
      return Response.json({ verificationRequired: true }, { status: 202 });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to send a verification email.";
      return Response.json({ error: message }, { status: 503 });
    }
  }

  const name =
    parsed.input.askerName ||
    session.displayName ||
    email.split("@")[0] ||
    "Visitor";

  try {
    const result = await createVisitorQuestion({
      ...parsed.input,
      askerName: name,
      askerEmail: email,
    });
    await notifyPersonalReplies({
      kind: `New question: ${parsed.input.title}`,
      name,
      email,
      detail: sanitizeRichText(parsed.input.bodyHtml).text,
      link: new URL(`/${encodeURIComponent(parsed.input.locale ?? "en")}/questions`, getPublicSiteUrl()).toString(),
    });
    return Response.json({ id: result.id }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save the question.";
    return Response.json({ error: message }, { status: 503 });
  }
}