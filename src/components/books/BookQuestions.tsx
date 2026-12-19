"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatDate } from "@/lib/format";
import { HumanCheck } from "@/components/site/HumanCheck";

type Question = {
  id: string;
  name: string;
  question: string;
  answer: string;
  createdAt: string | null;
};

type ReaderSession = { email: string; displayName: string };

export function BookQuestions({ bookSlug }: { bookSlug: string }) {
  const t = useTranslations("books.questions");
  const tVerification = useTranslations("readerVerification");
  const tHumanCheck = useTranslations("humanCheck");
  const locale = useLocale();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [reader, setReader] = useState<ReaderSession | null>(null);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [humanCheckToken, setHumanCheckToken] = useState("");
  const [humanCheckAnswer, setHumanCheckAnswer] = useState("");
  const [humanCheckVersion, setHumanCheckVersion] = useState(0);

  function resetHumanCheck() {
    setHumanCheckAnswer("");
    setHumanCheckToken("");
    setHumanCheckVersion((version) => version + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/book-questions?bookSlug=${encodeURIComponent(bookSlug)}`, { signal: controller.signal });
        const data = (await response.json()) as { questions?: Question[]; error?: string };
        if (!response.ok) throw new Error(data.error || t("loadError"));
        setQuestions(data.questions ?? []);
      } catch (error) {
        if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : t("loadError"));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    void fetch("/api/reader/session", { signal: controller.signal })
      .then(async (response) => {
        const data = (await response.json()) as { session?: ReaderSession | null };
        if (response.ok && data.session) {
          setReader(data.session);
          setEmail(data.session.email);
          setName(data.session.displayName);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [bookSlug, t]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !question.trim()) return;
    if (!reader && !email.trim()) {
      setStatus(t("emailRequired"));
      return;
    }
    setBusy(true);
    setStatus("");
    try {
      const response = await fetch("/api/book-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookSlug,
          question: question.trim(),
          name: name.trim(),
          email: email.trim(),
          locale,
          humanCheckToken,
          humanCheckAnswer,
        }),
      });
      const data = (await response.json()) as { error?: string; verificationRequired?: boolean };
      if (response.status === 202 && data.verificationRequired) {
        resetHumanCheck();
        setStatus(tVerification("sent"));
        return;
      }
      if (!response.ok) {
        resetHumanCheck();
        throw new Error(data.error === "HUMAN_CHECK_INVALID" ? tHumanCheck("invalid") : data.error || t("saveError"));
      }
      setQuestion("");
      resetHumanCheck();
      setFormOpen(false);
      setStatus(t("submitted"));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : t("saveError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14px] text-muted">{t("intro")}</p>
        <button
          type="button"
          onClick={() => {
            setFormOpen((open) => !open);
            setStatus("");
          }}
          aria-expanded={formOpen}
          aria-controls={`book-question-form-${bookSlug}`}
          className="min-h-10 border border-rule bg-white px-4 py-2 text-[13px] font-semibold text-text hover:border-link hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link"
        >
          {formOpen ? t("cancel") : t("ask")}
        </button>
      </div>

      {loadError ? (
        <p role="alert" className="mt-4 text-[13px] text-new">{loadError}</p>
      ) : loading ? (
        <p role="status" className="mt-4 text-[13px] text-muted">{t("loading")}</p>
      ) : questions.length === 0 ? (
        <p className="mt-5 border-y border-rule py-5 text-[14px] text-muted">{t("empty")}</p>
      ) : (
        <ul className="mt-5 divide-y divide-rule border-y border-rule">
          {questions.map((item) => (
            <li key={item.id} className="py-5">
              <p className="text-[15px] leading-6 font-semibold text-text">{item.question}</p>
              <p className="mt-1 text-[12px] text-muted">
                {t("askedBy", { name: item.name })}
                {item.createdAt ? ` · ${formatDate(item.createdAt, locale)}` : ""}
              </p>
              <div className="mt-4 border-s-2 border-link ps-4">
                <p className="text-[11px] font-semibold tracking-wide text-link uppercase">{t("answer")}</p>
                <p className="mt-1 whitespace-pre-wrap text-[14px] leading-6 text-text">{item.answer}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {formOpen ? (
        <form id={`book-question-form-${bookSlug}`} onSubmit={submit} className="mt-5 space-y-3 border border-rule bg-panel p-4 sm:p-5">
          {!reader ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor={`book-question-name-${bookSlug}`} className="mb-1 block text-[12px] font-semibold text-text">{t("yourName")}</label>
                <input id={`book-question-name-${bookSlug}`} value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required className="w-full border border-rule bg-white px-3 py-2 text-[13px] outline-none focus:border-link" />
              </div>
              <div>
                <label htmlFor={`book-question-email-${bookSlug}`} className="mb-1 block text-[12px] font-semibold text-text">{t("yourEmail")}</label>
                <input id={`book-question-email-${bookSlug}`} type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={120} required className="w-full border border-rule bg-white px-3 py-2 text-[13px] outline-none focus:border-link" />
              </div>
            </div>
          ) : null}
          <div>
            <label htmlFor={`book-question-body-${bookSlug}`} className="mb-1 block text-[12px] font-semibold text-text">{t("questionLabel")}</label>
            <textarea id={`book-question-body-${bookSlug}`} value={question} onChange={(event) => setQuestion(event.target.value)} rows={4} maxLength={2000} required className="w-full border border-rule bg-white px-3 py-2 text-[13px] outline-none focus:border-link" />
          </div>
          {!reader ? (
            <HumanCheck
              key={humanCheckVersion}
              scope="question"
              token={humanCheckToken}
              answer={humanCheckAnswer}
              onTokenChange={setHumanCheckToken}
              onAnswerChange={setHumanCheckAnswer}
            />
          ) : null}
          <p className="text-[12px] text-muted">{t("moderationNote")}</p>
          <button type="submit" disabled={busy || (!reader && (!humanCheckToken || humanCheckAnswer.length !== 6))} className="min-h-10 bg-link px-4 py-2 text-[13px] font-semibold text-white hover:bg-link-hover disabled:opacity-60">
            {busy ? t("sending") : t("submit")}
          </button>
        </form>
      ) : null}
      {status ? <p role="status" className="mt-3 text-[13px] text-muted">{status}</p> : null}
    </div>
  );
}
