import { revalidateTag } from "next/cache";
import { isAdmin, isSameOriginRequest } from "@/lib/admin-auth";
import { deleteBookQuestion, saveBookQuestionAnswer } from "@/lib/book-questions";

type Params = { params: Promise<{ id: string }> };

function denied(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });
  return null;
}

export async function PATCH(request: Request, { params }: Params) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
  const originError = denied(request);
  if (originError) return originError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!body || typeof body !== "object") return Response.json({ error: "Invalid request body." }, { status: 400 });
  const input = body as { answer?: unknown; isApproved?: unknown };
  if (typeof input.answer !== "string" || input.answer.length > 5_000) {
    return Response.json({ error: "Enter an answer of up to 5,000 characters." }, { status: 400 });
  }
  if (typeof input.isApproved !== "boolean") return Response.json({ error: "Choose whether to publish the Q&A." }, { status: 400 });
  if (input.isApproved && !input.answer.trim()) return Response.json({ error: "Add an answer before publishing this Q&A." }, { status: 400 });

  const { id } = await params;
  try {
    await saveBookQuestionAnswer(id, input.answer, input.isApproved);
    revalidateTag("book-questions", "max");
    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save the answer.";
    return Response.json({ error: message }, { status: 503 });
  }
}

export async function DELETE(request: Request, { params }: Params) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
  const originError = denied(request);
  if (originError) return originError;
  const { id } = await params;
  try {
    await deleteBookQuestion(id);
    revalidateTag("book-questions", "max");
    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to delete the question.";
    return Response.json({ error: message }, { status: 503 });
  }
}
