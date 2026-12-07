"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";

const inputClass = "w-full border border-rule bg-white px-3 py-2 text-[14px] outline-none focus:border-link";

/** Lets the site owner choose which personal inbox receives comment/question/contact notifications. */
export function PersonalRepliesCard({ initialEmail }: { initialEmail: string }) {
  const t = useTranslations("dashboard.contacts");
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: "saved" | "error"; text: string } | null>(null);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch("/api/admin/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json().catch(() => ({}))) as { email?: string; error?: string };
      if (!response.ok || !data.email) throw new Error(data.error || t("personalRepliesError"));
      setEmail(data.email);
      setStatus({ kind: "saved", text: t("personalRepliesSaved") });
    } catch (caught) {
      setStatus({ kind: "error", text: caught instanceof Error ? caught.message : t("personalRepliesError") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mb-6 max-w-2xl border border-rule bg-panel px-4 py-4" aria-labelledby="personal-replies-heading">
      <h2 id="personal-replies-heading" className="text-[15px] font-semibold text-text">
        {t("personalRepliesTitle")}
      </h2>
      <p className="mt-1 text-[13px] text-muted">{t("personalRepliesHint")}</p>
      <form onSubmit={save} className="mt-3 flex flex-wrap items-end gap-3">
        <div className="min-w-[240px] flex-1">
          <label htmlFor="personal-replies-email" className="mb-1 block text-[12px] font-semibold text-text">
            {t("personalRepliesLabel")}
          </label>
          <input
            id="personal-replies-email"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={inputClass}
          />
        </div>
        <button type="submit" disabled={busy} className="bg-link px-4 py-2 text-[13px] font-semibold text-white hover:bg-link-hover disabled:opacity-60">
          {busy ? t("personalRepliesSaving") : t("personalRepliesSave")}
        </button>
      </form>
      {status ? (
        <p role="status" className={`mt-2 text-[13px] ${status.kind === "saved" ? "text-edition" : "text-new"}`}>
          {status.text}
        </p>
      ) : null}
    </section>
  );
}
