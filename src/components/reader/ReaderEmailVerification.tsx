"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export function ReaderEmailVerification({ token }: { token: string }) {
  const t = useTranslations("readerVerification");
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");

  async function verify() {
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/reader/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!response.ok) {
        setError(response.status === 400 ? t("invalid") : t("failure"));
        return;
      }
      setVerified(true);
    } catch {
      setError(t("failure"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-xl px-4 py-12 sm:px-6">
      <h1 className="text-[24px] font-semibold text-text">{t("title")}</h1>
      {verified ? (
        <>
          <p role="status" className="mt-4 text-[15px] leading-relaxed text-text">{t("verified")}</p>
          <Link href="/reader" className="mt-6 inline-flex min-h-11 items-center bg-link px-4 py-2 text-[14px] font-semibold text-white hover:bg-link-hover">
            {t("continue")}
          </Link>
        </>
      ) : (
        <>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">{t("intro")}</p>
          {!token ? <p role="alert" className="mt-4 text-[14px] text-new">{t("invalid")}</p> : null}
          {error ? <p role="alert" className="mt-4 text-[14px] text-new">{error}</p> : null}
          {token ? (
            <button
              type="button"
              onClick={() => void verify()}
              disabled={busy}
              className="mt-6 min-h-11 touch-manipulation bg-link px-4 py-2 text-[14px] font-semibold text-white hover:bg-link-hover disabled:opacity-60"
            >
              {busy ? t("verifying") : t("confirm")}
            </button>
          ) : null}
          <p className="mt-5 text-[13px]">
            <Link href="/reader" className="text-link underline underline-offset-2 hover:text-link-hover">{t("requestNew")}</Link>
          </p>
        </>
      )}
    </section>
  );
}
