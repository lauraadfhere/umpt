import { isSameOriginRequest } from "@/lib/admin-auth";
import { readUnsubscribeToken } from "@/lib/subscriber-unsubscribe";
import { unsubscribeSubscriber } from "@/lib/subscribers";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }
  const token = body && typeof body === "object" && typeof (body as { token?: unknown }).token === "string"
    ? (body as { token: string }).token
    : "";
  const email = readUnsubscribeToken(token);
  if (!email) return Response.json({ error: "This unsubscribe link is invalid or expired." }, { status: 400 });
  try {
    await unsubscribeSubscriber(email);
    return Response.json({ unsubscribed: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update your subscription.";
    return Response.json({ error: message }, { status: 503 });
  }
}
