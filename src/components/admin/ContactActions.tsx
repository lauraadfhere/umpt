"use client";

import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

export function ContactActions({ id, isHandled, subject }: { id: string; isHandled: boolean; subject: string }) {
  const t = useTranslations("dashboard.contacts");
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [replyOpen, setReplyOpen] = useState(false);
  const [reply, setReply] = useState("");
  const [replyError, setReplyError] = useState("");
  const [replySent, setReplySent] = useState(false);

  async function setHandled(handled: boolean) {
    setBusy("handle");
    try {
      const response = await fetch(`/api/admin/contacts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isHandled: handled }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        window.alert(data.error || t("updateError"));
        return;
      }
      router.refresh();
    } catch {
      window.alert(t("networkError"));
    } finally {
      setBusy("");
    }
  }

  async function remove() {
    if (!window.confirm(t("deleteConfirm", { subject: subject || t("noSubject") }))) return;
    setBusy("delete");
    try {
      const response = await fetch(`/api/admin/contacts/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        window.alert(data.error || t("deleteError"));
        return;
      }
      router.refresh();
    } catch {
      window.alert(t("networkError"));
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="w-full space-y-3">
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => {
            setReplyOpen((open) => !open);
            setReplyError("");
          }}
          disabled={Boolean(busy)}
          className="text-[13px] font-semibold text-link hover:underline disabled:opacity-50"
        >
          {t("composeReply")}
        </button>
        <button type="button" onClick={() => setHandled(!isHandled)} disabled={Boolean(busy)} className="text-[13px] text-link hover:underline disabled:opacity-50">
          {busy === "handle" ? t("saving") : isHandled ? t("markNew") : t("markHandled")}
        </button>
        <button type="button" onClick={remove} disabled={Boolean(busy)} className="text-[13px] text-link hover:underline disabled:opacity-50">
          {busy === "delete" ? t("deleting") : t("delete")}
        </button>
      </div>
      {replyOpen ? (
        <div className="space-y-2">
          <label htmlFor={`contact-reply-${id}`} className="block text-[13px] font-semibold text-text">
            {t("replyLabel")}
          </label>
          <textarea
            id={`contact-reply-${id}`}
            value={reply}
            onChange={(event) => {
              setReply(event.target.value);
              setReplySent(false);
            }}
            maxLength={4000}
            rows={5}
            className="w-full border border-rule bg-white px-3 py-2 text-[14px] leading-6 text-text outline-none focus:border-link"
          />
          {replyError ? <p role="alert" className="text-[13px] text-new">{replyError}</p> : null}
          {replySent ? <p role="status" className="text-[13px] text-link">{t("replySent")}</p> : null}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={async () => {
                setBusy("reply");
                setReplyError("");
                setReplySent(false);
                try {
                  const response = await fetch(`/api/admin/contacts/${id}/reply`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ message: reply }),
                  });
                  const data = (await response.json().catch(() => ({}))) as { error?: string };
                  if (!response.ok) {
                    setReplyError(data.error || t("replyError"));
                    return;
                  }
                  setReply("");
                  setReplySent(true);
                  router.refresh();
                } catch {
                  setReplyError(t("networkError"));
                } finally {
                  setBusy("");
                }
              }}
              disabled={Boolean(busy) || !reply.trim()}
              className="bg-link px-3 py-2 text-[13px] font-semibold text-white hover:bg-link-hover disabled:opacity-60"
            >
              {busy === "reply" ? t("sendingReply") : t("sendReply")}
            </button>
            <button type="button" onClick={() => setReplyOpen(false)} disabled={Boolean(busy)} className="px-2 py-2 text-[13px] text-muted hover:underline disabled:opacity-50">
              {t("cancelReply")}
            </button>
          </div>
        </div>
      ) : replySent ? (
        <p role="status" className="text-[13px] text-link">{t("replySent")}</p>
      ) : null}
    </div>
  );
}
