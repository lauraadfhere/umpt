import { createComment, getComments, prepareCommentMessage, questionIdFromCommentSlug } from "@/lib/comments";
import { verifyHumanCheck } from "@/lib/human-check";
import { getPublicSiteUrl } from "@/lib/branded-email";
import { notifyPersonalReplies } from "@/lib/notifications";
import { getReaderSession, normaliseReaderEmail } from "@/lib/reader-auth";
import { requestReaderEmailVerification } from "@/lib/reader-email-verification";

const MAX_NAME_LENGTH = 80;
const MAX_COMMENT_LENGTH = 12_000;
const MAX_SLUG_LENGTH = 200;
const OBJECT_ID = /^[A-Za-z0-9]{1,64}$/;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const slug = params.get("slug")?.trim() ?? "";
  const postId = params.get("postId")?.trim() || undefined;
  if (!slug || slug.length > MAX_SLUG_LENGTH) return Response.json({ error: "A post slug is required." }, { status: 400 });
  if (postId && !OBJECT_ID.test(postId)) return Response.json({ error: "Invalid post id." }, { status: 400 });
  try {
    return Response.json({ comments: await getComments({ slug, postId }) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load comments.";
    return Response.json({ error: message }, { status: 503 });
  }
}

export async function POST(request: Request) {
  let input: {
    slug?: unknown;
    postId?: unknown;
    name?: unknown;
    email?: unknown;
    message?: unknown;
    parentId?: unknown;
    humanCheckToken?: unknown;
    humanCheckAnswer?: unknown;
    locale?: unknown;
  };
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  // A verified reader session already proves a human — only ask for the check once.
  const session = await getReaderSession();
  if (!session && !verifyHumanCheck(input.humanCheckToken, input.humanCheckAnswer, "comment")) {
    return Response.json({ error: "HUMAN_CHECK_INVALID" }, { status: 400 });
  }

  const slug = typeof input.slug === "string" ? input.slug.trim() : "";
  const postId = typeof input.postId === "string" ? input.postId.trim() : undefined;
  const parentId = typeof input.parentId === "string" ? input.parentId.trim() : undefined;
  if (postId && !OBJECT_ID.test(postId)) return Response.json({ error: "Invalid post id." }, { status: 400 });
  if (parentId && !OBJECT_ID.test(parentId)) return Response.json({ error: "Invalid parent comment." }, { status: 400 });
  const rawMessage = typeof input.message === "string" ? input.message.trim() : "";
  const { html: message, text } = prepareCommentMessage(rawMessage);
  const emailInput = typeof input.email === "string" ? input.email.trim() : "";
  const email = session?.email ?? normaliseReaderEmail(emailInput);
  if (!email) {
    return Response.json({ error: "Enter your email to comment. No password is required." }, { status: 400 });
  }

  if (!session) {
    try {
      await requestReaderEmailVerification(email, input.locale, request);
      return Response.json({ verificationRequired: true }, { status: 202 });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to send a verification email.";
      return Response.json({ error: message }, { status: 503 });
    }
  }

  const name =
    (typeof input.name === "string" && input.name.trim() ? input.name.trim() : null) || session.displayName || email.split("@")[0] || "Reader";
  if (!slug || !text || name.length > MAX_NAME_LENGTH || message.length > MAX_COMMENT_LENGTH) {
    return Response.json({ error: "Enter a comment within the allowed length." }, { status: 400 });
  }

  try {
    const locale = typeof input.locale === "string" && /^[a-z]{2}(?:-[A-Z]{2})?$/.test(input.locale) ? input.locale : "en";
    const comment = await createComment({ slug, postId, name, email, locale, message, parentId });
    const questionId = questionIdFromCommentSlug(slug);
    const linkPath = questionId
      ? `/${encodeURIComponent(locale)}/questions/${encodeURIComponent(questionId)}#comments`
      : `/${encodeURIComponent(locale)}/posts/${encodeURIComponent(slug)}#comments`;
    await notifyPersonalReplies({
      kind: parentId ? `New reply on “${slug}”` : questionId ? `New answer on “${slug}”` : `New comment on “${slug}”`,
      name,
      email,
      detail: text,
      link: new URL(linkPath, getPublicSiteUrl()).toString(),
    });
    return Response.json({ comment }, { status: 201 });
  } catch (error) {
    const err = error instanceof Error ? error.message : "Unable to save comment.";
    return Response.json({ error: err }, { status: 503 });
  }
}
