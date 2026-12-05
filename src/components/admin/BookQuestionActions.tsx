"use client";

import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

export function BookQuestionActions({
  id,
  answer: initialAnswer,
  isApproved,
}: {
  id: string;
  answer: string;
  isApproved: boolean;
}) {
  const t = useTranslations("dashboard.bookQuestions");
  const router = useRouter();
  const [answer, setAnswer] = useState(initialAnswer);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const publish = submitter instanceof HTMLButtonElement && submitter.value === "publish";
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      const response = await fetch(`/api/admin/book-questions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer, isApproved: publish }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error || t("saveError"));
      setStatus(publish ? t("publishedNotice") : t("draftSaved"));
      router.refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : t("saveError"));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(t("deleteConfirm"))) return;
    setBusy(true);
    setStatus("");
    try {
      const response = await fetch(`/api/admin/book-questions/${id}`, { method: "DELETE" });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error || t("deleteError"));
      router.refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : t("deleteError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-3 border-t border-rule px-5 py-4">
      <label htmlFor={`book-answer-${id}`} className="block text-[12px] font-semibold text-text">{t("answerLabel")}</label>
      <textarea id={`book-answer-${id}`} value={answer} onChange={(event) => setAnswer(event.target.value)} maxLength={5000} rows={4} className="w-full border border-rule bg-white px-3 py-2 text-[13px] leading-5 outline-none focus:border-link" />
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" value="draft" disabled={busy} className="min-h-9 border border-rule bg-white px-3 py-1.5 text-[13px] font-semibold text-text hover:border-link disabled:opacity-50">
          {busy ? t("saving") : t("saveDraft")}
        </button>
        <button type="submit" value="publish" disabled={busy || !answer.trim()} className="min-h-9 bg-link px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-link-hover disabled:opacity-50">
          {busy ? t("saving") : isApproved ? t("saveAndPublish") : t("publish")}
        </button>
        <button type="button" onClick={remove} disabled={busy} className="text-[13px] text-new hover:underline disabled:opacity-50">
          {busy ? t("deleting") : t("delete")}
        </button>
      </div>
      {status ? <p role="status" className="text-[12px] text-muted">{status}</p> : null}
    </form>
  );
}
