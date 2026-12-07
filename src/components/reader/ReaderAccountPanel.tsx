"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Loader } from "@/components/ui/Loader";
import { formatDate } from "@/lib/format";
import { parseRichText, richTextToPlain } from "@/lib/richtext";
import type { ReaderActivityStats, ReaderComment } from "@/lib/comments";

type Session = { email: string; displayName: string };

const inputClass = "w-full border border-rule bg-white px-3 py-2 text-[14px] text-text outline-none focus:border-link";
const labelClass = "mb-1 block text-[13px] font-semibold text-text";

function plainMessage(html: string) {
  return richTextToPlain(parseRichText(html)) || html.replace(/<[^>]*>/g, " ").trim();
}

function CommentItem({ comment, locale, onRefresh }: { comment: ReaderComment; locale: string; onRefresh: () => void }) {
  const t = useTranslations("account");
  const tHub = useTranslations("reader.hub");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.message);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/reader/comments/${comment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: draft }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error || t("networkError"));
      setEditing(false);
      onRefresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("networkError"));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(tHub("deleteConfirm"))) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/reader/comments/${comment.id}`, { method: "DELETE" });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || t("networkError"));
      }
      onRefresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("networkError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="border border-rule bg-white px-4 py-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/posts/${comment.slug}`} className="text-[14px] font-semibold text-link hover:underline">
            {comment.slug}
          </Link>
          <p className="mt-0.5 text-[12px] text-muted">{formatDate(comment.createdAt, locale) || "—"}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {comment.isReply ? <span className="bg-panel px-2 py-0.5 text-[11px] font-semibold text-muted">{t("replyBadge")}</span> : null}
          <span className={`px-2 py-0.5 text-[11px] font-semibold ${comment.isApproved ? "bg-panel text-edition" : "bg-[#fdf2f2] text-new"}`}>
            {comment.isApproved ? tHub("statusPublished") : tHub("statusPending")}
          </span>
        </div>
      </div>
      {editing ? (
        <textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={4} className="mt-3 w-full border border-rule px-3 py-2 text-[14px] outline-none focus:border-link" />
      ) : (
        <p className="mt-3 text-[14px] leading-relaxed text-text">{plainMessage(comment.message)}</p>
      )}
      {error ? (
        <p role="alert" className="mt-2 text-[13px] text-new">
          {error}
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-3 text-[13px]">
        <span className="text-muted">
          ▲ {comment.likes} · ▼ {comment.dislikes}
        </span>
        {!comment.isApproved ? (
          <>
            <button type="button" disabled={busy} onClick={() => (editing ? void save() : setEditing(true))} className="text-link hover:underline disabled:opacity-60">
              {editing ? (busy ? tHub("saving") : tHub("saveEdit")) : tHub("edit")}
            </button>
            {editing ? (
              <button type="button" onClick={() => setEditing(false)} className="text-muted hover:underline">
                {tHub("cancel")}
              </button>
            ) : (
              <button type="button" disabled={busy} onClick={() => void remove()} className="text-new hover:underline disabled:opacity-60">
                {tHub("withdraw")}
              </button>
            )}
          </>
        ) : (
          <Link href={`/posts/${comment.slug}#comments`} className="text-link hover:underline">
            {tHub("viewThread")}
          </Link>
        )}
      </div>
    </article>
  );
}

function CommentsSection() {
  const t = useTranslations("account");
  const tHub = useTranslations("reader.hub");
  const locale = useLocale();
  const [comments, setComments] = useState<ReaderComment[] | null>(null);
  const [stats, setStats] = useState<ReaderActivityStats | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    fetch("/api/reader/hub", { cache: "no-store" })
      .then(async (response) => {
        const data = (await response.json().catch(() => ({}))) as {
          comments?: ReaderComment[];
          stats?: ReaderActivityStats;
          error?: string;
        };
        if (!response.ok) throw new Error(data.error || "load");
        setComments(data.comments ?? []);
        setStats(data.stats ?? null);
        setError("");
      })
      .catch(() => {
        setError(t("networkError"));
        setComments([]);
      });
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section>
      <h2 className="mb-1.5 text-[17px] font-semibold text-text">{t("activityTitle")}</h2>
      <p className="mb-4 text-[13px] leading-5 text-muted">{t("activityHint")}</p>

      {stats ? (
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: t("statTotal"), value: stats.total },
            { label: t("statPublished"), value: stats.approved },
            { label: t("statPending"), value: stats.pending },
            { label: t("statReplies"), value: stats.replies },
          ].map((item) => (
            <div key={item.label} className="border border-rule bg-panel px-3 py-2.5 text-center">
              <p className="text-[18px] font-semibold leading-none text-text tabular-nums">{item.value}</p>
              <p className="mt-1.5 text-[11px] font-semibold tracking-wide text-muted uppercase">{item.label}</p>
            </div>
          ))}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="border-s-4 border-new bg-panel px-4 py-3 text-[14px] text-new">
          {error}
        </p>
      ) : comments === null ? (
        <div className="flex justify-center py-6">
          <Loader size={24} />
        </div>
      ) : comments.length === 0 ? (
        <p className="border border-rule bg-panel px-4 py-3 text-[14px] text-muted">{tHub("noComments")}</p>
      ) : (
        <div className="space-y-3">
          {comments.map((comment) => (
            <CommentItem key={comment.id} comment={comment} locale={locale} onRefresh={() => void load()} />
          ))}
        </div>
      )}

      <Link href="/reader" className="mt-4 inline-block text-[13px] font-semibold text-link hover:underline">
        {t("viewHub")}
      </Link>
    </section>
  );
}

export function ReaderAccountPanel() {
  const t = useTranslations("account");
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/reader/session", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: { session?: Session | null }) => {
        if (active) setSession(data.session ?? null);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function authenticate(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const response = await fetch("/api/reader/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, displayName, mode }),
      });
      const data = (await response.json().catch(() => ({}))) as { session?: Session; error?: string };
      if (!response.ok || !data.session) {
        setError(data.error || t("networkError"));
        return;
      }
      setSession(data.session);
      setPassword("");
    } catch {
      setError(t("networkError"));
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(event: FormEvent) {
    event.preventDefault();
    setError("");
    setStatus("");
    if (newPassword !== confirmPassword) {
      setError(t("passwordMismatch"));
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/reader/account", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error || t("networkError"));
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setStatus(t("updated"));
    } catch {
      setError(t("networkError"));
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await fetch("/api/reader/session", { method: "DELETE" });
      setSession(null);
      setStatus("");
      setError("");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader size={28} />
      </div>
    );
  }

  if (session) {
    return (
      <div className="space-y-8">
        <section className="border border-rule bg-panel px-4 py-4">
          <p className="text-[14px] font-semibold text-text">{session.displayName}</p>
          <p className="mt-0.5 break-all text-[13px] text-muted">{t("signedInAs", { email: session.email })}</p>
          <button type="button" onClick={() => void signOut()} disabled={busy} className="mt-3 text-[13px] font-semibold text-link hover:underline disabled:opacity-50">
            {busy ? t("signingOut") : t("signOut")}
          </button>
        </section>

        <CommentsSection />

        <section>
          <h2 className="mb-4 text-[17px] font-semibold text-text">{t("changePasswordTitle")}</h2>
          <form onSubmit={changePassword} className="space-y-4">
            <div>
              <label htmlFor="account-current" className={labelClass}>{t("currentPassword")}</label>
              <input id="account-current" type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="account-new" className={labelClass}>{t("newPassword")}</label>
              <input id="account-new" type="password" autoComplete="new-password" required minLength={8} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="account-confirm" className={labelClass}>{t("confirmPassword")}</label>
              <input id="account-confirm" type="password" autoComplete="new-password" required minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className={inputClass} />
            </div>
            {error ? <p role="alert" className="border-s-4 border-new bg-panel px-4 py-3 text-[14px] text-new">{error}</p> : null}
            {status ? <p role="status" className="border-s-4 border-edition bg-panel px-4 py-3 text-[14px] text-text">{status}</p> : null}
            <button type="submit" disabled={busy} className="bg-link px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-link-hover disabled:opacity-60">
              {busy ? t("updating") : t("update")}
            </button>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex border-b border-rule text-[14px] font-semibold" role="tablist">
        {(["login", "register"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={mode === tab}
            onClick={() => {
              setMode(tab);
              setError("");
              setStatus("");
            }}
            className={`px-4 py-2.5 ${mode === tab ? "border-b-2 border-link text-link" : "text-muted hover:text-text"}`}
          >
            {tab === "login" ? t("signIn") : t("createAccount")}
          </button>
        ))}
      </div>

      <form onSubmit={authenticate} className="space-y-4">
        <div>
          <label htmlFor="account-email" className={labelClass}>{t("email")}</label>
          <input id="account-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} />
        </div>
        {mode === "register" ? (
          <div>
            <label htmlFor="account-name" className={labelClass}>{t("displayName")}</label>
            <input id="account-name" type="text" autoComplete="nickname" maxLength={80} value={displayName} onChange={(event) => setDisplayName(event.target.value)} className={inputClass} />
          </div>
        ) : null}
        <div>
          <label htmlFor="account-password" className={labelClass}>{t("password")}</label>
          <input
            id="account-password"
            type="password"
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            required
            minLength={mode === "register" ? 8 : 1}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={inputClass}
          />
          {mode === "register" ? <p className="mt-1 text-[12px] text-muted">{t("passwordHint")}</p> : null}
        </div>
        {error ? <p role="alert" className="border-s-4 border-new bg-panel px-4 py-3 text-[14px] text-new">{error}</p> : null}
        <button type="submit" disabled={busy} className="bg-link px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-link-hover disabled:opacity-60">
          {busy ? (mode === "register" ? t("creating") : t("signingIn")) : mode === "register" ? t("createAccount") : t("signIn")}
        </button>
      </form>
      <p className="mt-4 text-[13px] leading-5 text-muted">{t("noEmailNeeded")}</p>
    </div>
  );
}
