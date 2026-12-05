"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { Book } from "@/lib/catalog";
import type { Subscriber } from "@/lib/subscribers";
import { formatDate } from "@/lib/format";
import { DeleteSubscriberButton } from "@/components/admin/DeleteSubscriberButton";

const MAX_RECIPIENTS = 10;

type Props = {
  subscribers: Subscriber[];
  books: Pick<Book, "slug" | "title">[];
  locale: string;
};

export function SubscriberCampaign({ subscribers, books, locale }: Props) {
  const t = useTranslations("dashboard.subscribers");
  const [bookSlug, setBookSlug] = useState(books[0]?.slug ?? "");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);

  const activeSubscribers = subscribers.filter((subscriber) => subscriber.status.toLowerCase() === "active");
  const activeIds = new Set(activeSubscribers.map((subscriber) => subscriber.id));
  const selectedActiveIds = selectedIds.filter((id) => activeIds.has(id));
  const normalizedSearch = search.trim().toLowerCase();
  const visibleSubscribers = activeSubscribers.filter((subscriber) =>
    subscriber.email.toLowerCase().includes(normalizedSearch),
  );
  const displayedSubscribers = subscribers.filter((subscriber) =>
    subscriber.email.toLowerCase().includes(normalizedSearch),
  );
  const allVisibleSelected = visibleSubscribers.length > 0
    && visibleSubscribers.every((subscriber) => selectedActiveIds.includes(subscriber.id));

  function toggleSubscriber(id: string) {
    setMessage("");
    setSelectedIds((current) => {
      const currentActive = current.filter((selectedId) => activeIds.has(selectedId));
      return currentActive.includes(id)
        ? currentActive.filter((selectedId) => selectedId !== id)
        : currentActive.length < MAX_RECIPIENTS ? [...currentActive, id] : currentActive;
    });
  }

  function toggleVisibleSubscribers() {
    setMessage("");
    if (allVisibleSelected) {
      const visibleIds = new Set(visibleSubscribers.map((subscriber) => subscriber.id));
      setSelectedIds((current) => current.filter((id) => !visibleIds.has(id)));
      return;
    }

    const alreadySelected = new Set(selectedActiveIds);
    const availableSlots = Math.max(0, MAX_RECIPIENTS - selectedActiveIds.length);
    const additions = visibleSubscribers
      .filter((subscriber) => !alreadySelected.has(subscriber.id))
      .slice(0, availableSlots)
      .map((subscriber) => subscriber.id);
    setSelectedIds([...selectedActiveIds, ...additions]);
    if (additions.length < visibleSubscribers.filter((subscriber) => !alreadySelected.has(subscriber.id)).length) {
      setMessage(t("selectionLimit"));
      setMessageIsError(false);
    }
  }

  async function sendAnnouncement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !bookSlug || selectedActiveIds.length === 0) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/subscribers/book-announcement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookSlug, subscriberIds: selectedActiveIds }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        sentCount?: number;
        failedIds?: string[];
      };
      if (!response.ok && typeof data.sentCount !== "number") {
        throw new Error(data.error || t("sendError"));
      }

      const failedIds = Array.isArray(data.failedIds) ? data.failedIds : [];
      setSelectedIds(failedIds);
      setMessage(t("sendResult", { sent: data.sentCount ?? 0, failed: failedIds.length }));
      setMessageIsError(failedIds.length > 0);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("sendError"));
      setMessageIsError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={sendAnnouncement} className="border-b border-rule pb-5">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <label className="block text-[13px] font-semibold text-text">
            {t("chooseBook")}
            <select
              value={bookSlug}
              onChange={(event) => setBookSlug(event.target.value)}
              disabled={busy || books.length === 0}
              className="mt-1.5 min-h-11 w-full border border-rule bg-white px-3 text-[14px] font-normal text-text focus:border-link focus:outline-none focus:ring-2 focus:ring-link/20 disabled:bg-panel"
            >
              <option value="">{t("chooseBookPlaceholder")}</option>
              {books.map((book) => <option key={book.slug} value={book.slug}>{book.title}</option>)}
            </select>
          </label>
          <label className="block text-[13px] font-semibold text-text">
            {t("searchSubscribers")}
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("searchPlaceholder")}
              className="mt-1.5 min-h-11 w-full border border-rule bg-white px-3 text-[14px] font-normal text-text placeholder:text-muted focus:border-link focus:outline-none focus:ring-2 focus:ring-link/20"
            />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-semibold text-text">{t("campaignTitle")}</p>
            <p className="mt-1 max-w-2xl text-[13px] leading-5 text-muted">
              {t("campaignHint", { count: selectedActiveIds.length, max: MAX_RECIPIENTS })}
            </p>
          </div>
          <button
            type="submit"
            disabled={busy || !bookSlug || selectedActiveIds.length === 0 || books.length === 0}
            className="min-h-11 bg-link px-4 py-2.5 text-[14px] font-semibold text-white hover:bg-link-hover focus:outline-none focus:ring-2 focus:ring-link/40 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? t("sending") : t("sendAnnouncement")}
          </button>
        </div>
        {!books.length ? <p className="mt-3 text-[13px] text-new">{t("noBooks")}</p> : null}
        {!activeSubscribers.length ? <p className="mt-3 text-[13px] text-muted">{t("noActiveSubscribers")}</p> : null}
        {message ? (
          <p role={messageIsError ? "alert" : "status"} className={`mt-3 text-[13px] ${messageIsError ? "text-new" : "text-text"}`}>
            {message}
          </p>
        ) : null}
      </form>

      <div className="overflow-x-auto">
        <table className="w-full text-start text-[14px]">
          <thead>
            <tr className="border-b-2 border-text text-[13px] text-muted">
              <th className="w-12 px-3 py-2.5 text-start font-semibold">
                <input
                  type="checkbox"
                  aria-label={t("selectVisible")}
                  checked={allVisibleSelected}
                  onChange={toggleVisibleSubscribers}
                  disabled={busy || visibleSubscribers.length === 0}
                  className="size-4 accent-link"
                />
              </th>
              <th className="px-3 py-2.5 text-start font-semibold">{t("email")}</th>
              <th className="px-3 py-2.5 text-start font-semibold">{t("locale")}</th>
              <th className="px-3 py-2.5 text-start font-semibold">{t("source")}</th>
              <th className="px-3 py-2.5 text-start font-semibold">{t("subscribed")}</th>
              <th className="px-3 py-2.5 text-start font-semibold">{t("status")}</th>
              <th className="px-3 py-2.5 text-start font-semibold">{t("actions")}</th>
            </tr>
          </thead>
          <tbody>
            {displayedSubscribers.map((subscriber) => {
              const isActive = subscriber.status.toLowerCase() === "active";
              const isSelected = selectedActiveIds.includes(subscriber.id);
              return (
                <tr key={subscriber.id} className="border-b border-[#eeeeee] align-top">
                  <td className="px-3 py-3">
                    {isActive ? (
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSubscriber(subscriber.id)}
                        disabled={busy || (!isSelected && selectedActiveIds.length >= MAX_RECIPIENTS)}
                        aria-label={t("selectSubscriber", { email: subscriber.email })}
                        className="size-4 accent-link disabled:opacity-40"
                      />
                    ) : null}
                  </td>
                  <td className="px-3 py-3 font-medium text-text">
                    <a href={`mailto:${subscriber.email}`} className="text-link hover:underline">{subscriber.email}</a>
                  </td>
                  <td className="px-3 py-3 text-muted">{subscriber.locale?.toUpperCase() || "—"}</td>
                  <td className="px-3 py-3 text-muted">{subscriber.source}</td>
                  <td className="px-3 py-3 text-muted">{formatDate(subscriber.createdAt, locale) || "—"}</td>
                  <td className="px-3 py-3 text-muted">{t(isActive ? "active" : "unsubscribed")}</td>
                  <td className="px-3 py-3"><DeleteSubscriberButton id={subscriber.id} email={subscriber.email} /></td>
                </tr>
              );
            })}
            {displayedSubscribers.length === 0 ? (
              <tr><td colSpan={7} className="px-3 py-5 text-[14px] text-muted">
                {normalizedSearch && subscribers.length > 0 ? t("noSearchResults") : t("empty")}
              </td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
