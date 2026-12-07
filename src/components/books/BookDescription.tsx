"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { sanitizeRichText } from "@/lib/richtext";

/** Collapsible book blurb (Kindle-style “Read more”). Renders rich HTML or legacy plain text. */
export function BookDescription({ text }: { text: string }) {
  const t = useTranslations("books.detail");
  const [expanded, setExpanded] = useState(false);
  const isHtml = /<[a-z!/]/i.test(text);
  const { html, plainText } = useMemo(
    () => (isHtml ? { html: sanitizeRichText(text).html, plainText: sanitizeRichText(text).text } : { html: "", plainText: text }),
    [text, isHtml],
  );

  const paragraphs = isHtml ? [] : text.split(/\n{2,}/).map((part) => part.trim()).filter(Boolean);
  const showToggle = plainText.length > 420 || paragraphs.length > 3;

  return (
    <div className="text-[15px] leading-[1.6] text-text">
      {isHtml ? (
        <div
          className={`site-rich break-words [&_a]:text-link [&_a]:underline hover:[&_a]:text-link-hover [&_blockquote]:border-s-2 [&_blockquote]:border-rule [&_blockquote]:ps-4 [&_h2]:mt-6 [&_h2]:text-[19px] [&_h2]:font-semibold [&_h3]:mt-5 [&_h3]:text-[17px] [&_h3]:font-semibold [&_li]:my-1 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:ps-6 [&_p]:mt-3 [&_p:first-child]:mt-0 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:ps-6 ${!expanded && showToggle ? "max-h-[9.5rem] overflow-hidden" : ""}`}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <div className={`space-y-3 ${!expanded && showToggle ? "max-h-[9.5rem] overflow-hidden" : ""}`}>
          {paragraphs.map((paragraph, index) => {
            const lines = paragraph.split("\n").map((line) => line.trim()).filter(Boolean);
            const bullets = lines.filter((line) => line.startsWith("•") || line.startsWith("-"));
            if (bullets.length > 0 && bullets.length === lines.length) {
              return (
                <ul key={index} className="list-disc space-y-1 ps-5">
                  {bullets.map((line) => (
                    <li key={line}>{line.replace(/^[•-]\s*/, "")}</li>
                  ))}
                </ul>
              );
            }
            return <p key={index}>{paragraph}</p>;
          })}
        </div>
      )}
      {showToggle && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="mt-2 text-[14px] font-semibold text-link hover:underline"
        >
          {expanded ? t("readLess") : t("readMore")}
        </button>
      )}
    </div>
  );
}
