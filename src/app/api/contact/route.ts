import { createContactMessage, readContactInput } from "@/lib/contact";
import { sendTransactionalEmail } from "@/lib/email";
import { verifyHumanCheck } from "@/lib/human-check";
import { notifyPersonalReplies } from "@/lib/notifications";
import { contactAcknowledgementEmail } from "@/lib/operational-email";
import { sanitizeRichText } from "@/lib/richtext";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const submitted = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  if (!verifyHumanCheck(submitted.humanCheckToken, submitted.humanCheckAnswer, "contact")) {
    return Response.json({ error: "HUMAN_CHECK_INVALID" }, { status: 400 });
  }

  const parsed = readContactInput(body);
  if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });

  try {
    const result = await createContactMessage(parsed.input);
    let emailConfirmationSent = false;
    if (process.env.OQUMAIL_API_KEY?.trim()) {
      try {
        const email = await contactAcknowledgementEmail(parsed.input.locale, parsed.input.name);
        await sendTransactionalEmail({ to: parsed.input.email, ...email });
        emailConfirmationSent = true;
      } catch (error) {
        console.error("Unable to send contact acknowledgement email.", error);
      }
      await notifyPersonalReplies({
        kind: `New contact message: ${parsed.input.subject}`,
        name: parsed.input.name,
        email: parsed.input.email,
        detail: sanitizeRichText(parsed.input.messageHtml).text,
      });
    }
    return Response.json({ id: result.id, emailConfirmationSent }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to send the message.";
    return Response.json({ error: message }, { status: 503 });
  }
}
