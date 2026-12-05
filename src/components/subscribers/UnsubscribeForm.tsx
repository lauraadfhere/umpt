"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

export function UnsubscribeForm({ token }: { token: string }) {
  const t = useTranslations("newsletterUnsubscribe");
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState("");

  async function unsubscribe() {
    if (busy || !token) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/subscribers/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; unsubscribed?: boolean };
      if (!response.ok) throw new Error(data.error || t("error"));
      setComplete(Boolean(data.unsubscribed));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl border border-rule bg-white p-5 sm:p-8">
      {complete ? (
        <p role="status" className="text-[15px] leading-6 text-text">{t("success")}</p>
      ) : (
        <>
          <p className="text-[15px] leading-6 text-text">{token ? t("intro") : t("invalid")}</p>
          {token ? (
            <button type="button" onClick={() => void unsubscribe()} disabled={busy} className="mt-5 min-h-11 bg-link px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-link-hover disabled:opacity-60">
              {busy ? t("working") : t("confirm")}
            </button>
          ) : null}
          {error ? <p role="alert" className="mt-4 text-[13px] text-new">{error}</p> : null}
        </>
      )}
    </div>
  );
}
