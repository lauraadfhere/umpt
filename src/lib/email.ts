type TransactionalEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

const OQUMAIL_ENDPOINT = "https://api.oqumail.com/api/v1/emails";

export async function sendTransactionalEmail(email: TransactionalEmail): Promise<void> {
  const apiKey = process.env.OQUMAIL_API_KEY?.trim();
  if (!apiKey) throw new Error("Email delivery is not configured. Set OQUMAIL_API_KEY.");

  const response = await fetch(OQUMAIL_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      to: [email.to],
      subject: email.subject,
      text: email.text,
      html: email.html,
      fromName: process.env.OQUMAIL_FROM_NAME?.trim() || "Buriet",
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (response.status !== 202) {
    throw new Error(`OquMail rejected the message (HTTP ${response.status}).`);
  }
}
