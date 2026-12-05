import { isAdmin, isSameOriginRequest } from "@/lib/admin-auth";
import { getBookBySlug } from "@/lib/catalog";
import { bookAnnouncementEmail } from "@/lib/operational-email";
import { getSubscribers } from "@/lib/subscribers";
import { createUnsubscribeToken } from "@/lib/subscriber-unsubscribe";
import { sendTransactionalEmail } from "@/lib/email";
import { routing } from "@/i18n/routing";
import { getPublicSiteUrl } from "@/lib/branded-email";

const MAX_RECIPIENTS = 10;

export async function POST(request: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
  if (!isSameOriginRequest(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!body || typeof body !== "object") return Response.json({ error: "Invalid request body." }, { status: 400 });

  const raw = body as { bookSlug?: unknown; subscriberIds?: unknown };
  const bookSlug = typeof raw.bookSlug === "string" ? raw.bookSlug.trim() : "";
  const subscriberIds = Array.isArray(raw.subscriberIds) && raw.subscriberIds.length <= MAX_RECIPIENTS
    && raw.subscriberIds.every((id) => typeof id === "string")
    ? [...new Set(raw.subscriberIds as string[])]
    : [];
  if (!bookSlug || bookSlug.length > 120) return Response.json({ error: "Choose a book." }, { status: 400 });
  if (!subscriberIds.length || subscriberIds.length > MAX_RECIPIENTS) {
    return Response.json({ error: `Select between 1 and ${MAX_RECIPIENTS} subscribers per send.` }, { status: 400 });
  }
  if (subscriberIds.some((id) => !/^[A-Za-z0-9]{1,64}$/.test(id))) {
    return Response.json({ error: "The subscriber selection is invalid." }, { status: 400 });
  }

  try {
    const [book, subscribers] = await Promise.all([getBookBySlug(bookSlug), getSubscribers()]);
    if (!book) return Response.json({ error: "Book not found." }, { status: 404 });
    const selected = subscribers.filter(
      (subscriber) => subscriberIds.includes(subscriber.id) && subscriber.status.toLowerCase() === "active" && subscriber.email,
    );
    if (selected.length !== subscriberIds.length) {
      return Response.json({ error: "One or more selected subscribers are no longer active. Refresh the list and try again." }, { status: 409 });
    }

    const baseUrl = getPublicSiteUrl();
    const failedIds: string[] = [];
    for (let index = 0; index < selected.length; index += 5) {
      const batch = selected.slice(index, index + 5);
      const results = await Promise.all(
        batch.map(async (subscriber) => {
          try {
            const requestedLocale = subscriber.locale?.toLowerCase().split("-")[0];
            const locale = routing.locales.find((supported) => supported === requestedLocale) ?? routing.defaultLocale;
            const token = createUnsubscribeToken(subscriber.email);
            const unsubscribeUrl = `${baseUrl}/${locale}/newsletter/unsubscribe?token=${encodeURIComponent(token)}`;
            const email = await bookAnnouncementEmail(locale, book, unsubscribeUrl);
            await sendTransactionalEmail({ to: subscriber.email, ...email });
            return { id: subscriber.id, sent: true };
          } catch (error) {
            console.error("Book announcement delivery failed.", { subscriberId: subscriber.id, error });
            return { id: subscriber.id, sent: false };
          }
        }),
      );
      failedIds.push(...results.filter((result) => !result.sent).map((result) => result.id));
    }

    const sentCount = selected.length - failedIds.length;
    return Response.json({ sentCount, failedIds }, { status: sentCount === 0 ? 503 : 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to send the book announcement.";
    return Response.json({ error: message }, { status: 503 });
  }
}
