"use client";

import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import type { SocialLinks } from "@/lib/social-config";
import { Panel } from "@/components/ui/SectionTitle";

const inputClass = "w-full border border-rule bg-white px-3 py-2 text-[14px] outline-none focus:border-link";
const labelClass = "mb-1 block text-[13px] font-semibold text-text";

export function SocialLinksForm({ initial }: { initial: SocialLinks }) {
  const t = useTranslations("dashboard.social");
  const tDash = useTranslations("dashboard");
  const router = useRouter();
  const [settings, setSettings] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  function update(key: keyof SocialLinks, value: string) {
    setSettings((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch("/api/admin/social-links", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = (await response.json().catch(() => ({}))) as SocialLinks & { error?: string };
      if (!response.ok) {
        setError(data.error || t("saveError"));
        return;
      }
      setSettings(data);
      setSaved(true);
      router.refresh();
    } catch {
      setError(tDash("networkError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      {error ? <p role="alert" className="border-s-4 border-new bg-panel px-4 py-3 text-[14px] text-new">{error}</p> : null}
      {saved ? <p role="status" className="border-s-4 border-edition bg-panel px-4 py-3 text-[14px] text-text">{t("saved")}</p> : null}
      <Panel title={t("linksTitle")}>
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label htmlFor="social-linkedin" className={labelClass}>{t("linkedin")}</label>
            <input
              id="social-linkedin"
              type="url"
              inputMode="url"
              maxLength={500}
              placeholder="https://www.linkedin.com/company/…"
              value={settings.linkedinUrl}
              onChange={(event) => update("linkedinUrl", event.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="social-youtube" className={labelClass}>{t("youtube")}</label>
            <input
              id="social-youtube"
              type="url"
              inputMode="url"
              maxLength={500}
              placeholder="https://www.youtube.com/@…"
              value={settings.youtubeUrl}
              onChange={(event) => update("youtubeUrl", event.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <p className="mt-4 text-[13px] text-muted">{t("urlHint")}</p>
      </Panel>
      <button type="submit" disabled={busy} className="bg-link px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-link-hover disabled:opacity-60">
        {busy ? t("saving") : t("save")}
      </button>
    </form>
  );
}
