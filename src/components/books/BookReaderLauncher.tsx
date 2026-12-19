"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BookReader } from "@/components/books/BookReader";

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
  triggerLabel: string;
  variant?: "button" | "link";
};

/** Opens the book reader as a same-page full-screen overlay (Kindle-style) instead of navigating. */
export function BookReaderLauncher({ triggerLabel, variant = "button", ...reader }: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const close = () => setOpen(false);
  const triggerClass =
    variant === "link"
      ? "border border-rule bg-white px-4 py-2 text-[13px] font-semibold text-text hover:border-link hover:text-link"
      : "w-full max-w-[420px] self-center border border-rule bg-panel px-4 py-2.5 text-center text-[14px] font-semibold text-text hover:border-link hover:text-link lg:max-w-[200px]";

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={triggerClass} aria-haspopup="dialog">
        {triggerLabel}
      </button>
      {open && typeof document !== "undefined"
        ? createPortal(
            <div role="dialog" aria-modal="true" aria-label={reader.title} className="fixed inset-0 z-[80] flex flex-col bg-[#1a1a1a]">
              <BookReader {...reader} onClose={close} />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
