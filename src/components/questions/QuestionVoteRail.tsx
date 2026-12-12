"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

const voteKey = (id: string) => `umpt-qvoted-${id}`;
const viewKey = (id: string) => `umpt-viewed-${id}`;

const chevron = (direction: "up" | "down") => (
  <svg viewBox="0 0 36 36" aria-hidden className="h-9 w-9 fill-current">
    <path d={direction === "up" ? "M2 25h32L18 9z" : "M2 11h32L18 27z"} />
  </svg>
);

/** Stack Overflow-style vote rail: up arrow, score, down arrow — records the page view once per session. */
export function QuestionVoteRail({ questionId, initialVotes }: { questionId: string; initialVotes: number }) {
  const t = useTranslations("questions");
  const [votes, setVotes] = useState(initialVotes);
  const [voted, setVoted] = useState<"up" | "down" | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem(viewKey(questionId))) return;
    sessionStorage.setItem(viewKey(questionId), "1");
    void fetch(`/api/questions/${questionId}/view`, { method: "POST" }).catch(() => undefined);
  }, [questionId]);

  useEffect(() => {
    const stored = localStorage.getItem(voteKey(questionId));
    if (stored === "up" || stored === "down") queueMicrotask(() => setVoted(stored));
  }, [questionId]);

  async function cast(direction: "up" | "down") {
    if (voted) return;
    try {
      const response = await fetch(`/api/questions/${questionId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ direction }),
      });
      const data = (await response.json()) as { votes?: number };
      if (!response.ok) return;
      setVotes(data.votes ?? votes + (direction === "up" ? 1 : -1));
      setVoted(direction);
      localStorage.setItem(voteKey(questionId), direction);
    } catch {
      /* voting is best-effort */
    }
  }

  const arrowClass = (active: boolean) =>
    `flex h-10 w-10 items-center justify-center rounded-full border transition ${
      active
        ? "border-[#f08a24] bg-[#f08a24] text-white"
        : "border-rule bg-white text-[#6b6b6b] hover:border-[#9c9c9c] hover:bg-panel"
    } ${voted && !active ? "opacity-60" : ""}`;

  return (
    <div className="flex w-12 shrink-0 flex-col items-center gap-1 pt-1" role="group" aria-label={t("voteGroup")}>
      <button
        type="button"
        onClick={() => void cast("up")}
        disabled={voted === "down"}
        aria-label={t("upvote")}
        aria-pressed={voted === "up"}
        className={arrowClass(voted === "up")}
      >
        {chevron("up")}
      </button>
      <span className="py-1 text-center text-[19px] font-semibold text-text" aria-label={t("voteScore", { count: votes })}>
        {votes}
      </span>
      <button
        type="button"
        onClick={() => void cast("down")}
        disabled={voted === "up"}
        aria-label={t("downvote")}
        aria-pressed={voted === "down"}
        className={arrowClass(voted === "down")}
      >
        {chevron("down")}
      </button>
      <button
        type="button"
        onClick={() => setSaved((current) => !current)}
        aria-label={t("save")}
        aria-pressed={saved}
        className="mt-2 flex h-8 w-8 items-center justify-center rounded-sm text-[#6b6b6b] transition hover:bg-panel hover:text-text"
      >
        <svg viewBox="0 0 18 18" aria-hidden className={`h-4 w-4 ${saved ? "fill-[#f08a24]" : "fill-current"}`}>
          <path d="M3 17V3c0-1.1.9-2 2-2h8a2 2 0 0 1 2 2v14l-6-4-6 4z" />
        </svg>
      </button>
    </div>
  );
}
