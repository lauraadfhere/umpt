import { revalidateTag } from "next/cache";
import { isAdmin, isSameOriginRequest } from "@/lib/admin-auth";
import { createCommentReply, prepareCommentMessage } from "@/lib/comments";
import { sendTransactionalEmail } from "@/lib/email";
import { getPublicSiteUrl } from "@/lib/branded-email";
import { commentReplyEmail } from "@/lib/operational-email";

const MAX_COMMENT_LENGTH = 2_000;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
  if (!isSameOriginRequest(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });

  const { id } = await params;
  if (!id) return Response.json({ error: "A comment id is required." }, { status: 400 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const rawMessage = typeof (body as { message?: unknown })?.message === "string" ? (body as { message: string }).message.trim() : "";
  const { html: message, text } = prepareCommentMessage(rawMessage);
  if (!text || message.length > MAX_COMMENT_LENGTH) {
    return Response.json({ error: "Enter a reply within the allowed length." }, { status: 400 });
  }

  try {
    const reply = await createCommentReply(id, message);
    revalidateTag("comments", "max");
    let notificationSent = false;
    if (reply.recipientEmail && process.env.OQUMAIL_API_KEY?.trim()) {
      try {
        const locale = /^[a-z]{2}(?:-[A-Z]{2})?$/.test(reply.locale) ? reply.locale : "en";
        const discussionUrl = new URL(
          `/${encodeURIComponent(locale)}/posts/${encodeURIComponent(reply.slug)}`,
          getPublicSiteUrl(),
        ).toString();
        const email = await commentReplyEmail(reply.locale, reply.recipientName, text, discussionUrl);
        await sendTransactionalEmail({ to: reply.recipientEmail, ...email });
        notificationSent = true;
      } catch (error) {
        console.error("Unable to send comment-reply notification.", error);
      }
    }
    return Response.json({ reply, notificationSent, notificationAttempted: Boolean(reply.recipientEmail) }, { status: 201 });
  } catch (error) {
    const messageText = error instanceof Error ? error.message : "Unable to save the reply.";
    return Response.json({ error: messageText }, { status: 503 });
  }
}
