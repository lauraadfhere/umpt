"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";

const areaClass =
  "w-full border border-rule bg-white px-3 py-2 font-mono text-[13px] leading-5 text-text outline-none focus:border-link";
const labelClass = "mb-1 block text-[13px] font-semibold text-text";

type Scripts = { headCode: string; bodyCode: string };

export function ScriptsForm({ initial }: { initial: Scripts }) {
  const t = useTranslations("dashboard.scripts");
  const tDash = useTranslations("dashboard");
  const [headCode, setHeadCode] = useState(initial.headCode);
  const [bodyCode, setBodyCode] = useState(initial.bodyCode);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: "saved" | "error"; text: string } | null>(null);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch("/api/admin/scripts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ headCode, bodyCode }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error || tDash("networkError"));
      setStatus({ kind: "saved", text: t("saved") });
    } catch (caught) {
      setStatus({ kind: "error", text: caught instanceof Error ? caught.message : tDash("networkError") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="max-w-3xl space-y-5">
      <div>
        <label htmlFor="head-code" className={labelClass}>
          {t("headLabel")}
        </label>
        <textarea
          id="head-code"
          rows={6}
          spellCheck={false}
          value={headCode}
          onChange={(event) => setHeadCode(event.target.value)}
          placeholder={t("headPlaceholder")}
          className={areaClass}
        />
        <p className="mt-1 text-[12px] text-muted">{t("headHint")}</p>
      </div>
      <div>
        <label htmlFor="body-code" className={labelClass}>
          {t("bodyLabel")}
        </label>
        <textarea
          id="body-code"
          rows={6}
          spellCheck={false}
          value={bodyCode}
          onChange={(event) => setBodyCode(event.target.value)}
          placeholder={t("bodyPlaceholder")}
          className={areaClass}
        />
        <p className="mt-1 text-[12px] text-muted">{t("bodyHint")}</p>
      </div>
      {status ? (
        <p role="status" className={`text-[13px] ${status.kind === "saved" ? "text-edition" : "text-new"}`}>
          {status.text}
        </p>
      ) : null}
      <button type="submit" disabled={busy} className="bg-link px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-link-hover disabled:opacity-60">
        {busy ? t("saving") : t("save")}
      </button>
      <p className="text-[12px] text-muted">{t("warning")}</p>
    </form>
  );
}
