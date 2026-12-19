"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";

type Labels = {
  backToBook: string;
  prevPage: string;
  nextPage: string;
  pageOf: string;
  pagesOf: string;
  previewEnd: string;
  buyNow: string;
  noBuyLink: string;
  fontIncrease: string;
  fontDecrease: string;
  noPreview: string;
  pdfFrame: string;
};

type Props = {
  locale: string;
  slug: string;
  title: string;
  format: string;
  fileUrl: string;
  pages: string[];
  buyUrl: string;
  labels: Labels;
  /** When set the reader behaves like a modal: back/close call this instead of navigating. */
  onClose?: () => void;
};

function ArrowButton({ direction, onClick, disabled, label }: { direction: "prev" | "next"; onClick: () => void; disabled: boolean; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex size-12 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white transition hover:bg-white/15 disabled:opacity-25 sm:size-14"
    >
      <svg viewBox="0 0 24 24" className="size-6 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {direction === "prev" ? <path d="M15 5l-7 7 7 7" /> : <path d="M9 5l7 7-7 7" />}
      </svg>
    </button>
  );
}

function httpsFileUrl(url: string) {
  return url.startsWith("http://") ? `https://${url.slice("http://".length)}` : url;
}

export function BookReader({ locale, slug, title, format, fileUrl, pages, buyUrl, labels, onClose }: Props) {
  const pdfUrl = fileUrl ? httpsFileUrl(fileUrl) : "";
  const isPdf = format === "pdf" && Boolean(pdfUrl);
  // Kindle-style two-page spread: each "page" shows two sections side by side.
  const total = isPdf ? 1 : Math.max(1, Math.ceil(pages.length / 2));
  const [page, setPage] = useState(0);
  const [fontStep, setFontStep] = useState(0);
  const atEnd = !isPdf && total > 0 && page === total;

  const go = useCallback(
    (delta: number) => {
      setPage((current) => Math.min(total, Math.max(0, current + delta)));
    },
    [total],
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "ArrowLeft") go(-1);
      if (event.key === "ArrowRight") go(1);
      if (event.key === "Escape") onClose?.();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, onClose]);

  const percent = total > 0 ? Math.round(((Math.min(page, total - 1) + 1) / total) * 100) : 0;
  const pageLabel = useMemo(
    () =>
      labels.pagesOf
        .replace("{from}", String(Math.min(page * 2 + 1, pages.length)))
        .replace("{to}", String(Math.min(page * 2 + 2, pages.length)))
        .replace("{total}", String(pages.length)),
    [labels.pagesOf, page, pages.length],
  );

  const fontSizeClass = ["text-[15px] leading-7", "text-[17px] leading-8", "text-[19px] leading-9"][fontStep] ?? "text-[15px] leading-7";

  return (
    <div className={`flex flex-col text-white ${onClose ? "h-full min-h-0" : "min-h-screen"}`}>
      {/* Top bar */}
      <header className="flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-black px-3 sm:px-5">
        {onClose ? (
          <button type="button" onClick={onClose} className="flex items-center gap-2 text-[13px] font-semibold text-white/85 hover:text-white">
            <svg viewBox="0 0 24 24" className="size-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M15 5l-7 7 7 7" />
            </svg>
            {labels.backToBook}
          </button>
        ) : (
          <Link href={`/books/${slug}`} className="flex items-center gap-2 text-[13px] font-semibold text-white/85 hover:text-white">
            <svg viewBox="0 0 24 24" className="size-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M15 5l-7 7 7 7" />
            </svg>
            {labels.backToBook}
          </Link>
        )}
        <h1 className="min-w-0 flex-1 truncate text-center text-[14px] font-semibold text-white/90">{title}</h1>
        <div className="flex items-center gap-1.5">
          {!isPdf && total > 0 ? (
            <>
              <button type="button" onClick={() => setFontStep((v) => Math.max(0, v - 1))} disabled={fontStep === 0} aria-label={labels.fontDecrease} className="rounded px-2 py-1 text-[15px] font-bold text-white/80 hover:bg-white/10 disabled:opacity-30">
                A−
              </button>
              <button type="button" onClick={() => setFontStep((v) => Math.min(2, v + 1))} disabled={fontStep === 2} aria-label={labels.fontIncrease} className="rounded px-2 py-1 text-[17px] font-bold text-white/80 hover:bg-white/10 disabled:opacity-30">
                A+
              </button>
            </>
          ) : null}
          {onClose ? (
            <button type="button" onClick={onClose} aria-label={labels.backToBook} className="rounded p-1.5 text-white/80 hover:bg-white/10">
              <svg viewBox="0 0 24 24" className="size-4.5 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          ) : (
            <Link href={`/books/${slug}`} aria-label={labels.backToBook} className="rounded p-1.5 text-white/80 hover:bg-white/10">
              <svg viewBox="0 0 24 24" className="size-4.5 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </Link>
          )}
        </div>
      </header>

      {/* Reading surface */}
      <main className="relative flex min-h-0 flex-1 flex-col items-stretch">
        {!isPdf && total > 0 ? (
          <>
            <div className="absolute inset-y-0 left-2 z-10 flex items-center sm:left-5">
              <ArrowButton direction="prev" onClick={() => go(-1)} disabled={page === 0} label={labels.prevPage} />
            </div>
            <div className="absolute inset-y-0 right-2 z-10 flex items-center sm:right-5">
              <ArrowButton direction="next" onClick={() => go(1)} disabled={atEnd} label={labels.nextPage} />
            </div>
            <div className="mx-auto w-full max-w-[1180px] px-14 py-8 sm:px-20 sm:py-10">
              {atEnd ? (
                <div className="flex min-h-[50vh] flex-col items-center justify-center gap-5 text-center">
                  <p className="text-[17px] font-semibold text-white/90">{labels.previewEnd}</p>
                  {buyUrl ? (
                    <a href={buyUrl} target="_blank" rel="noopener noreferrer" className="bg-[#f0c14b] px-7 py-3 text-[15px] font-semibold text-[#111] hover:bg-[#ddb347]">
                      {labels.buyNow}
                    </a>
                  ) : (
                    <span className="text-[14px] text-white/60">{labels.noBuyLink}</span>
                  )}
                </div>
              ) : (
                <div dir={locale === "ar" ? "rtl" : "ltr"} className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
                  {[pages[page * 2], pages[page * 2 + 1]].map((html, index) => (
                    <article
                      key={index}
                      dir={locale === "ar" ? "rtl" : "ltr"}
                      className={`site-rich break-words bg-white px-6 py-8 text-[#1a1a1a] shadow-2xl sm:px-10 sm:py-10 ${fontSizeClass} ${html ? "" : "hidden md:block"} [&_a]:text-link [&_a]:underline [&_blockquote]:border-s-2 [&_blockquote]:border-neutral-300 [&_blockquote]:ps-4 [&_h1]:mb-6 [&_h1]:text-center [&_h1]:text-[24px] [&_h1]:font-bold [&_h1]:tracking-wide [&_h2]:mt-7 [&_h2]:text-[20px] [&_h2]:font-semibold [&_h3]:mt-6 [&_h3]:text-[17px] [&_h3]:font-semibold [&_li]:my-1.5 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:ps-7 [&_p]:mt-4 [&_p:first-child]:mt-0 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:ps-7`}
                      dangerouslySetInnerHTML={{ __html: html ?? "" }}
                    />
                  ))}
                </div>
              )}
            </div>
          </>
        ) : isPdf ? (
          <iframe src={pdfUrl} title={labels.pdfFrame} className="min-h-[70vh] w-full flex-1 border-0 bg-white" />
        ) : (
          <div className="flex flex-1 items-center justify-center px-6">
            <p className="text-[15px] text-white/70">{labels.noPreview}</p>
          </div>
        )}
      </main>

      {/* Progress bar */}
      {!isPdf && total > 0 ? (
        <footer className="shrink-0 border-t border-white/10 bg-black px-5 py-3">
          <div className="mx-auto flex max-w-[820px] items-center gap-4">
            <input
              type="range"
              min={0}
              max={total}
              value={page}
              onChange={(event) => setPage(Number(event.target.value))}
              aria-label={pageLabel}
              className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-white/25 accent-[#f0c14b]"
            />
            <span className="shrink-0 text-[12px] tabular-nums text-white/75">
              {atEnd ? `${pages.length}/${pages.length}` : pageLabel} · {percent}%
            </span>
          </div>
        </footer>
      ) : null}
    </div>
  );
}
