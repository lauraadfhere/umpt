"use client";

import { useEffect, useId, useState } from "react";
import { useTranslations } from "next-intl";
import type { HumanCheckScope } from "@/lib/human-check";

type Props = {
  scope: HumanCheckScope;
  token: string;
  answer: string;
  onTokenChange: (token: string) => void;
  onAnswerChange: (answer: string) => void;
};

export function HumanCheck({ scope, token, answer, onTokenChange, onAnswerChange }: Props) {
  const t = useTranslations("humanCheck");
  const id = useId();
  const [challenge, setChallenge] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);
  const inputId = `${id}-answer`;
  const instructionsId = `${id}-instructions`;

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/human-check?scope=${scope}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const data = (await response.json()) as { challenge?: string; token?: string; error?: string };
        if (!response.ok || !data.challenge || !data.token) throw new Error(data.error || t("loadError"));
        if (!controller.signal.aborted) {
          setChallenge(data.challenge);
          onTokenChange(data.token);
          setError("");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError(t("loadError"));
          onTokenChange("");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [scope, refreshCount, onTokenChange, t]);

  function refresh() {
    setLoading(true);
    setError("");
    setChallenge("");
    onTokenChange("");
    onAnswerChange("");
    setRefreshCount((count) => count + 1);
  }

  return (
    <div role="group" aria-labelledby={`${id}-title`} className="space-y-2 border border-rule bg-white p-3">
      <p id={`${id}-title`} className="text-[13px] font-semibold text-text">
        {t("title")}
      </p>
      <p id={instructionsId} className="text-[13px] text-muted">
        {t("instructions")}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <span
          aria-label={challenge ? t("codeAccessible", { code: challenge }) : undefined}
          aria-busy={loading}
          dir="ltr"
          className="inline-flex min-h-11 items-center border border-rule bg-panel px-4 font-mono text-[20px] font-bold tracking-[0.3em] text-text"
        >
          {loading ? t("loading") : challenge}
        </span>
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="min-h-11 px-2 text-[13px] font-semibold text-link underline underline-offset-2 hover:text-link-hover disabled:opacity-60"
        >
          {t("newCode")}
        </button>
      </div>
      <label htmlFor={inputId} className="block text-[13px] font-semibold text-text">
        {t("answer")}
      </label>
      <input
        id={inputId}
        type="text"
        dir="ltr"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        inputMode="text"
        maxLength={6}
        placeholder={t("placeholder")}
        value={answer}
        onChange={(event) => onAnswerChange(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
        aria-describedby={instructionsId}
        required
        className="w-full max-w-[220px] border border-rule bg-white px-3 py-2 text-[16px] tracking-[0.12em] text-text outline-none focus:border-link sm:text-[14px]"
      />
      {error ? (
        <p role="alert" className="text-[13px] text-new">
          {error}
        </p>
      ) : null}
      {!loading && token && answer.length === 6 ? (
        <p className="sr-only" aria-live="polite">
          {t("ready")}
        </p>
      ) : null}
    </div>
  );
}
