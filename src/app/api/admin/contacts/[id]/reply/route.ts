import { isAdmin, isSameOriginRequest } from "@/lib/admin-auth";
import { getContactMessage } from "@/lib/contact";
import { sendTransactionalEmail } from "@/lib/email";
import { contactReplyEmail } from "@/lib/operational-email";
import { sanitizeRichText } from "@/lib/richtext";

const MAX_REPLY_LENGTH = 4_000;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
  if (!isSameOriginRequest(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });

  const { id } = await params;
  if (!id) return Response.json({ error: "A message id is required." }, { status: 400 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const rawReply = typeof (body as { message?: unknown })?.message === "string" ? (body as { message: string }).message.trim() : "";
  if (!rawReply || rawReply.length > MAX_REPLY_LENGTH) {
    return Response.json({ error: "Enter a reply within the allowed length." }, { status: 400 });
  }
  const { text, html } = sanitizeRichText(rawReply);
  if (!text || text.length > MAX_REPLY_LENGTH) {
    return Response.json({ error: "Enter a reply within the allowed length." }, { status: 400 });
  }

  try {
    const contact = await getContactMessage(id);
    if (!contact) return Response.json({ error: "Contact message not found." }, { status: 404 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) {
      return Response.json({ error: "This contact message has no valid reply address." }, { status: 422 });
    }
    const email = await contactReplyEmail(contact.locale, contact.name, contact.subject, { text, html });
    await sendTransactionalEmail({ to: contact.email, ...email });
    return Response.json({ sent: true }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to send the reply.";
    return Response.json({ error: message }, { status: 503 });
  }
}
