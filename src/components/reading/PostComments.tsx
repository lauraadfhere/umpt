"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/format";
import { namesMatch } from "@/lib/profile-config";
import { indexCommentsByParent } from "@/lib/comment-thread";
import { richTextToPlain, parseRichText } from "@/lib/richtext";
import { AuthorAvatar } from "@/components/ui/AuthorAvatar";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { CommentMessageBody } from "@/components/reading/CommentMessageBody";
import { CodeCopyEnhancer } from "@/components/site/CodeCopyEnhancer";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { uploadPublicImage } from "@/lib/client-upload";
import { HumanCheck } from "@/components/site/HumanCheck";

type Comment = {
  id: string;
  name: string;
  message: string;
  createdAt: string | null;
  parentId: string | null;
  isReply: boolean;
  likes: number;
  dislikes: number;
  readerProfileSlug: string | null;
};

type ReaderSession = { email: string; displayName: string };

function messageText(html: string) {
  const trimmed = html.trim();
  if (!trimmed) return "";
  return richTextToPlain(parseRichText(trimmed)) || trimmed.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function voteKey(id: string) {
  return `umpt-voted-${id}`;
}

function InlineReplyForm({
  parentId,
  canReply,
  onSubmit,
  t,
  answersMode,
}: {
  parentId: string;
  canReply: boolean;
  onSubmit: (parentId: string, message: string) => Promise<boolean>;
  t: ReturnType<typeof useTranslations>;
  answersMode?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  if (!canReply) return null;

  return (
    <>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="text-[13px] font-semibold text-link hover:underline">
          {t("reply")}
        </button>
      ) : null}
      {open ? (
        <div className={`mt-3 w-full basis-full border-t border-rule pt-3 ${answersMode ? "sm:pt-4" : ""}`}>
          <p className="mb-2 text-[13px] font-semibold text-text">{answersMode ? t("replyWithEditor") : t("reply")}</p>
          <RichTextEditor
            id={`comment-reply-${parentId}`}
            placeholder={t("replyPlaceholder")}
            value={message}
            onChange={setMessage}
            size="compact"
            uploadImage={uploadPublicImage}
          />
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy || !messageText(message)}
              onClick={async () => {
                setBusy(true);
                try {
                  const submitted = await onSubmit(parentId, message);
                  if (submitted) {
                    setMessage("");
                    setOpen(false);
                  }
                } finally {
                  setBusy(false);
                }
              }}
              className="min-h-11 touch-manipulation bg-link px-4 py-2 text-[14px] font-semibold text-white hover:bg-link-hover disabled:opacity-60"
            >
              {busy ? t("sending") : t("replySubmit")}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="text-[13px] text-muted hover:underline">
              {t("cancelReply")}
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

function CommentReplyBlock({
  comment,
  depth,
  avatarFor,
  votedIds,
  hydrated,
  onVote,
  onSubmitReply,
  canReply,
  t,
  locale,
  descendants,
  answersMode,
}: {
  comment: Comment;
  depth: number;
  avatarFor: (comment: Comment) => string | null;
  votedIds: Set<string>;
  hydrated: boolean;
  onVote: (id: string, direction: "like" | "dislike") => void;
  onSubmitReply: (parentId: string, message: string) => Promise<boolean>;
  canReply: boolean;
  t: ReturnType<typeof useTranslations>;
  locale: string;
  descendants: (id: string) => Comment[];
  answersMode?: boolean;
}) {
  const voted = hydrated && votedIds.has(comment.id);
  const nested = descendants(comment.id);
  const isNested = depth > 0;
  const showReply = canReply && depth < 4;

  return (
    <div
      className={isNested ? `mt-3 border-s-4 border-accent ${answersMode ? "bg-[#fafafa]" : "bg-panel"} px-3 py-3 sm:px-4` : ""}
      style={isNested ? { marginInlineStart: `${Math.min(depth, 4) * 0.75}rem` } : undefined}
    >
      <div className="flex gap-3">
        <AuthorAvatar name={comment.name} src={avatarFor(comment)} className={isNested ? "size-8" : answersMode ? "size-11" : "size-10"} useDefault />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <p className={`font-semibold text-text ${answersMode ? "text-[15px]" : "text-[14px]"}`}>
              {comment.readerProfileSlug ? (
                <Link href={`/user/${comment.readerProfileSlug}`} className="text-link hover:underline">
                  {comment.name}
                </Link>
              ) : (
                comment.name
              )}
            </p>
            {isNested ? (
              <span className="text-[11px] font-semibold tracking-wide text-muted uppercase">{t("replyBadge")}</span>
            ) : answersMode ? (
              <span className="text-[11px] font-semibold tracking-wide text-edition uppercase">{t("answerBadge")}</span>
            ) : null}
            {comment.createdAt && (
              <time dateTime={comment.createdAt} className="text-[12px] text-muted">
                {formatDate(comment.createdAt, locale)}
              </time>
            )}
          </div>
          <CommentMessageBody
            html={comment.message}
            plainClassName={answersMode ? "mt-3 text-[19px]" : "mt-2 text-[18px] sm:text-[15px]"}
          />
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px]">
            {!isNested || answersMode ? (
              <>
                <button
                  type="button"
                  disabled={voted}
                  onClick={() => void onVote(comment.id, "like")}
                  className="inline-flex min-h-11 min-w-11 touch-manipulation items-center justify-center gap-1.5 rounded-sm px-2 text-muted hover:text-link disabled:opacity-50"
                  aria-label={t("like")}
                >
                  <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 fill-current"><path d="M3 17h18L12 6z" /></svg>
                  <span>{comment.likes}</span>
                </button>
                <button
                  type="button"
                  disabled={voted}
                  onClick={() => void onVote(comment.id, "dislike")}
                  className="inline-flex min-h-11 min-w-11 touch-manipulation items-center justify-center gap-1.5 rounded-sm px-2 text-muted hover:text-new disabled:opacity-50"
                  aria-label={t("dislike")}
                >
                  <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 fill-current"><path d="M3 7h18l-9 11z" /></svg>
                  <span>{comment.dislikes}</span>
                </button>
              </>
            ) : null}
            {showReply ? (
              <InlineReplyForm parentId={comment.id} canReply={canReply} onSubmit={onSubmitReply} t={t} answersMode={answersMode} />
            ) : null}
          </div>
        </div>
      </div>
      {nested.map((child) => (
        <CommentReplyBlock
          key={child.id}
          comment={child}
          depth={depth + 1}
          avatarFor={avatarFor}
          votedIds={votedIds}
          hydrated={hydrated}
          onVote={onVote}
          onSubmitReply={onSubmitReply}
          canReply={canReply}
          t={t}
          locale={locale}
          descendants={descendants}
          answersMode={answersMode}
        />
      ))}
    </div>
  );
}

export function PostComments({
  slug,
  postId,
  editorial,
  heading,
  variant = "comments",
}: {
  slug: string;
  postId: string;
  editorial?: { name: string; avatarUrl?: string };
  heading?: string;
  /** Q&A pages use a richer answer layout with the same code-snippet Copy UI. */
  variant?: "comments" | "answers";
}) {
  const answersMode = variant === "answers";
  const t = useTranslations("reading.comments");
  const tVerification = useTranslations("readerVerification");
  const tHumanCheck = useTranslations("humanCheck");
  const locale = useLocale();
  const [comments, setComments] = useState<Comment[]>([]);
  const [reader, setReader] = useState<ReaderSession | null>(null);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [votedIds, setVotedIds] = useState<Set<string>>(new Set());
  const [hydrated, setHydrated] = useState(false);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [humanCheckToken, setHumanCheckToken] = useState("");
  const [humanCheckAnswer, setHumanCheckAnswer] = useState("");
  const [humanCheckVersion, setHumanCheckVersion] = useState(0);

  const { roots, descendants } = useMemo(() => indexCommentsByParent(comments), [comments]);

  const loadComments = useCallback(() => {
    return fetch(`/api/comments?slug=${encodeURIComponent(slug)}&postId=${encodeURIComponent(postId)}`)
      .then(async (response) => {
        const data = (await response.json()) as { comments?: Comment[]; error?: string };
        if (response.ok) setComments(data.comments ?? []);
        else setStatus(data.error || t("unavailable"));
      })
      .catch(() => setStatus(t("unavailable")));
  }, [slug, postId, t]);

  useEffect(() => {
    const voted = new Set<string>();
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key?.startsWith("umpt-voted-")) voted.add(key.replace("umpt-voted-", ""));
    }
    queueMicrotask(() => {
      setVotedIds(voted);
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetch("/api/reader/session", { signal: controller.signal })
        .then(async (response) => {
          const data = (await response.json()) as { session?: ReaderSession | null };
          if (response.ok && data.session) {
            setReader(data.session);
            setEmail(data.session.email);
            setName(data.session.displayName);
          }
        })
        .catch(() => undefined),
      loadComments(),
    ]).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [loadComments]);

  async function signIn(event: FormEvent) {
    event.preventDefault();
    if (!email.trim() || signingIn) return;
    setSigningIn(true);
    setStatus("");
    try {
      const response = await fetch("/api/reader/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), locale }),
      });
      const data = (await response.json()) as { session?: ReaderSession; error?: string; verificationSent?: boolean };
      if (response.status === 202 && data.verificationSent) {
        setStatus(tVerification("sent"));
        return;
      }
      if (!response.ok) throw new Error(data.error || t("signInError"));
      if (data.session) {
        setReader(data.session);
        setName(data.session.displayName);
        setEmail(data.session.email);
        setStatus(t("signedIn"));
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : t("signInError"));
    } finally {
      setSigningIn(false);
    }
  }

  async function postComment(body: { message: string; parentId?: string }): Promise<boolean> {
    if (!messageText(body.message)) return false;
    if (!reader && !email.trim()) {
      setNotice({ kind: "error", text: t("emailRequired") });
      return false;
    }
    setSubmitting(true);
    setStatus(t("sending"));
    setNotice(null);
    try {
      const response = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          postId,
          locale,
          email: email.trim(),
          name: name.trim() || undefined,
          message: body.message.trim(),
          humanCheckToken,
          humanCheckAnswer,
          ...(body.parentId ? { parentId: body.parentId } : {}),
        }),
      });
      const data = (await response.json()) as { error?: string; session?: ReaderSession; verificationRequired?: boolean };
      if (response.status === 202 && data.verificationRequired) {
        setHumanCheckAnswer("");
        setHumanCheckToken("");
        setHumanCheckVersion((version) => version + 1);
        setStatus("");
        setNotice({ kind: "success", text: tVerification("sent") });
        return false;
      }
      if (!response.ok) throw new Error(data.error || t("saveError"));
      if (!reader && email.trim()) {
        const sessionResponse = await fetch("/api/reader/session");
        const sessionData = (await sessionResponse.json()) as { session?: ReaderSession | null };
        if (sessionData.session) setReader(sessionData.session);
      }
      if (!body.parentId) setMessage("");
      setHumanCheckAnswer("");
      setHumanCheckToken("");
      setHumanCheckVersion((version) => version + 1);
      const successText = body.parentId ? t("replySaved") : t("saved");
      setStatus("");
      setNotice({ kind: "success", text: successText });
      await loadComments();
      return true;
    } catch (error) {
      const text =
        error instanceof Error && error.message === "HUMAN_CHECK_INVALID"
          ? tHumanCheck("invalid")
          : error instanceof Error
            ? error.message
            : t("saveError");
      setStatus("");
      setNotice({ kind: "error", text });
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    await postComment({ message });
  }

  const canReply = Boolean(reader) || email.trim().length > 0;

  async function vote(id: string, direction: "like" | "dislike") {
    if (typeof window !== "undefined" && localStorage.getItem(voteKey(id))) return;
    try {
      const response = await fetch(`/api/comments/${id}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ direction }),
      });
      const data = (await response.json()) as { likes?: number; dislikes?: number; error?: string };
      if (!response.ok) throw new Error(data.error || t("voteError"));
      setComments((current) =>
        current.map((comment) =>
          comment.id === id ? { ...comment, likes: data.likes ?? comment.likes, dislikes: data.dislikes ?? comment.dislikes } : comment,
        ),
      );
      localStorage.setItem(voteKey(id), direction);
      setVotedIds((current) => new Set(current).add(id));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : t("voteError"));
    }
  }

  const avatarFor = (comment: Comment) => {
    if (editorial && namesMatch(comment.name, editorial.name) && editorial.avatarUrl) {
      return editorial.avatarUrl;
    }
    return null;
  };

  return (
    <section id="comments" aria-labelledby="comments-heading" className="mt-12 scroll-mt-6 border-t border-rule pt-9 max-w-full">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle size="md" tone="accent">
          <span id="comments-heading">{heading ?? t("heading")}</span>
        </SectionTitle>
        {!loading && <span className="bg-panel px-2.5 py-1 text-[12px] font-semibold text-muted">{comments.length}</span>}
      </div>

      {!reader ? (
        <form onSubmit={signIn} className="mt-6 border border-rule bg-white px-5 py-5">
          <p className="text-[15px] font-semibold text-text">{t("join")}</p>
          <p className="mt-1 text-[13px] text-muted">{t("joinHint")}</p>
          <label htmlFor="reader-email" className="mt-4 mb-1 block text-[13px] font-semibold text-text">
            {t("yourEmail")}
          </label>
          <input
            id="reader-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            placeholder={t("emailPlaceholder")}
            className="w-full border border-rule bg-white px-3 py-2.5 text-[18px] outline-none focus:border-link sm:text-[14px]"
            required
          />
          <button type="submit" disabled={signingIn} className="mt-4 min-h-11 touch-manipulation bg-link px-4 py-2.5 text-[14px] font-semibold text-white hover:bg-link-hover disabled:opacity-60">
            {signingIn ? t("signingIn") : t("signIn")}
          </button>
        </form>
      ) : (
        <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
          <span>{t("signedInAs", { email: reader.email })}</span>
          <Link href="/reader" className="font-semibold text-link hover:underline">
            {t("openReaderSpace")}
          </Link>
        </p>
      )}

      <form onSubmit={submitComment} className={`mt-6 border border-rule px-5 py-5 ${answersMode ? "bg-white" : "bg-panel"}`}>
        <p className="text-[15px] font-semibold text-text">{answersMode ? t("leaveAnswer") : t("leave")}</p>
        {answersMode ? <p className="mt-1 text-[13px] text-muted">{t("leaveAnswerHint")}</p> : null}
        {reader ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="comment-name" className="mb-1 block text-[13px] font-semibold text-text">
                {t("yourName")}
              </label>
              <input
                id="comment-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                autoComplete="name"
                className="w-full border border-rule bg-white px-3 py-2.5 text-[18px] outline-none focus:border-link sm:text-[14px]"
              />
            </div>
            <div>
              <label htmlFor="comment-email-ro" className="mb-1 block text-[13px] font-semibold text-text">
                {t("yourEmail")}
              </label>
              <input id="comment-email-ro" value={reader.email} readOnly className="w-full border border-rule bg-[#f5f5f5] px-3 py-2.5 text-[18px] text-muted sm:text-[14px]" />
            </div>
          </div>
        ) : (
          <>
            <label htmlFor="comment-email-inline" className="mt-4 mb-1 block text-[13px] font-semibold text-text">
              {t("yourEmail")}
            </label>
            <input
              id="comment-email-inline"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              className="w-full border border-rule bg-white px-3 py-2.5 text-[18px] outline-none focus:border-link sm:text-[14px]"
              required
            />
          </>
        )}
        <div className="mt-4">
          <RichTextEditor
            id="comment-message"
            label={answersMode ? t("yourAnswer") : t("yourComment")}
            placeholder={answersMode ? t("answerPlaceholder") : t("commentPlaceholder")}
            value={message}
            onChange={setMessage}
            size={answersMode ? "default" : "compact"}
            uploadImage={uploadPublicImage}
          />
        </div>
        {!reader ? (
          <div className="mt-4">
            <HumanCheck
              key={humanCheckVersion}
              scope="comment"
              token={humanCheckToken}
              answer={humanCheckAnswer}
              onTokenChange={setHumanCheckToken}
              onAnswerChange={setHumanCheckAnswer}
            />
          </div>
        ) : null}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12px] text-muted">{t("reviewed")}</p>
          <button
            type="submit"
            disabled={submitting || !messageText(message) || (!reader && (!humanCheckToken || humanCheckAnswer.length !== 6))}
            className="min-h-11 touch-manipulation bg-link px-4 py-2.5 text-[14px] font-semibold text-white hover:bg-link-hover disabled:opacity-60"
          >
            {submitting ? t("sending") : answersMode ? t("submitAnswer") : t("submit")}
          </button>
        </div>
      </form>

      {status ? (
        <p role="status" className="mt-4 text-[14px] text-muted">
          {status}
        </p>
      ) : null}
      {notice ? (
        <p
          role="status"
          aria-live="polite"
          className={`mt-4 border-s-4 px-4 py-3 text-[14px] ${
            notice.kind === "success" ? "border-edition bg-panel text-text" : "border-new bg-white text-new"
          }`}
        >
          {notice.text}
        </p>
      ) : null}
      {loading && (
        <p role="status" className="mt-6 text-[14px] text-muted">
          {t("loading")}
        </p>
      )}
      {!loading && roots.length === 0 && <p className="mt-6 text-[14px] text-muted">{t("empty")}</p>}

      {roots.length > 0 && (
        <CodeCopyEnhancer>
          <ul className={`mt-8 ${answersMode ? "space-y-5" : "space-y-4"}`}>
            {roots.map((comment) => (
              <li
                key={comment.id}
                className={`border border-rule bg-white ${answersMode ? "px-4 py-5 shadow-[0_1px_0_rgba(0,0,0,0.04)] sm:px-5" : "px-3 py-4 sm:px-4"}`}
              >
                <CommentReplyBlock
                  comment={comment}
                  depth={0}
                  avatarFor={avatarFor}
                  votedIds={votedIds}
                  hydrated={hydrated}
                  onVote={vote}
                  onSubmitReply={(parentId, replyMessage) => postComment({ message: replyMessage, parentId })}
                  canReply={canReply}
                  t={t}
                  locale={locale}
                  descendants={descendants}
                  answersMode={answersMode}
                />
              </li>
            ))}
          </ul>
        </CodeCopyEnhancer>
      )}
    </section>
  );
}