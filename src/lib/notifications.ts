// Server-only: notifies the site owner's personal inbox when readers submit
// comments, questions or contact messages. The address is stored in Parse
// (SiteSettings, key "personal-replies") so it can be changed from the dashboard.
import { unstable_cache } from "next/cache";
import { config, writeHeaders, type ParseRecord } from "@/lib/parse";
import { sendTransactionalEmail } from "@/lib/email";

const SETTINGS_CLASS = "SiteSettings";
const SETTINGS_KEY = "personal-replies";

export const DEFAULT_PERSONAL_REPLIES_EMAIL = "belhachemiamohammed@gmail.com";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function findRecord(): Promise<ParseRecord | null> {
  try {
    const { url } = config();
    const parameters = new URLSearchParams({ where: JSON.stringify({ key: SETTINGS_KEY }), limit: "1" });
    const response = await fetch(`${url}/classes/${SETTINGS_CLASS}?${parameters}`, { headers: writeHeaders(), cache: "no-store" });
    const body = (await response.json().catch(() => ({}))) as { results?: ParseRecord[] };
    if (!response.ok) return null;
    return body.results?.[0] ?? null;
  } catch {
    return null;
  }
}

function normaliseEmail(value: unknown) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  return EMAIL_PATTERN.test(email) ? email : "";
}

async function loadEmail(): Promise<string> {
  const record = await findRecord();
  return normaliseEmail(record?.personalEmail) || DEFAULT_PERSONAL_REPLIES_EMAIL;
}

export const getPersonalRepliesEmail = unstable_cache(loadEmail, ["personal-replies"], {
  revalidate: 60,
  tags: ["notifications"],
});

export const getPersonalRepliesEmailUncached = loadEmail;

export async function savePersonalRepliesEmail(emailInput: string): Promise<string> {
  const email = normaliseEmail(emailInput);
  if (!email) throw new Error("Enter a valid email address.");
  const { url } = config();
  const existing = await findRecord();
  const response = await fetch(existing ? `${url}/classes/${SETTINGS_CLASS}/${existing.objectId}` : `${url}/classes/${SETTINGS_CLASS}`, {
    method: existing ? "PUT" : "POST",
    headers: writeHeaders(),
    body: JSON.stringify({ key: SETTINGS_KEY, personalEmail: email }),
    cache: "no-store",
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `Parse returned ${response.status}.`);
  }
  return email;
}

export type OwnerNotification = {
  kind: string;
  name: string;
  email: string;
  detail: string;
  link?: string;
};

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Best-effort email to the personal replies inbox. Never throws — submissions must not fail because of it. */
export async function notifyPersonalReplies(input: OwnerNotification): Promise<boolean> {
  if (!process.env.OQUMAIL_API_KEY?.trim()) return false;
  try {
    const to = await getPersonalRepliesEmail();
    if (!to) return false;
    const subject = `[Buriet] ${input.kind} from ${input.name || input.email}`;
    const lines = [input.kind, `From: ${input.name} <${input.email}>`, "", input.detail, ...(input.link ? ["", input.link] : [])];
    const text = lines.join("\n").slice(0, 8_000);
    const html = `
      <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#1a1a1a;max-width:560px">
        <p style="font-size:16px;font-weight:bold">${escapeHtml(input.kind)}</p>
        <p><strong>From:</strong> ${escapeHtml(input.name)} &lt;${escapeHtml(input.email)}&gt;</p>
        <div style="margin:16px 0;padding:12px;border-left:3px solid #0b57d0;background:#f7f7f7;white-space:pre-wrap">${escapeHtml(input.detail.slice(0, 4_000))}</div>
        ${input.link ? `<p><a href="${escapeHtml(input.link)}" style="color:#0b57d0">${escapeHtml(input.link)}</a></p>` : ""}
        <p style="color:#777;font-size:12px">Reply to the reader directly — this notification was sent to your Personal Replies address.</p>
      </div>`;
    await sendTransactionalEmail({ to, subject, text, html });
    return true;
  } catch (error) {
    console.error("Unable to send personal-replies notification.", error);
    return false;
  }
}
