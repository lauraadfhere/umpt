"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";

const ENHANCED_ATTR = "data-code-enhanced";
const MAX_HEIGHT = 320;

function enhance(container: HTMLElement | null, copyLabel: string, copiedLabel: string) {
  if (!container) return;
  for (const pre of Array.from(container.querySelectorAll("pre"))) {
    if (pre.closest(`[${ENHANCED_ATTR}]`)) continue;

    const wrapper = document.createElement("div");
    wrapper.setAttribute(ENHANCED_ATTR, "true");
    wrapper.className = "relative my-3";

    pre.style.maxHeight = `${MAX_HEIGHT}px`;
    pre.style.overflow = "auto";
    pre.style.margin = "0";
    pre.style.padding = "12px 14px";
    pre.style.background = "#f6f6f6";
    pre.style.border = "1px solid #e3e6e8";
    pre.style.borderRadius = "4px";
    pre.style.color = "#232629";
    pre.style.fontSize = "13px";
    pre.style.lineHeight = "1.5";
    pre.style.whiteSpace = "pre";
    pre.style.fontFamily = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

    const button = document.createElement("button");
    button.type = "button";
    const iconSvg = `<svg viewBox="0 0 18 18" aria-hidden="true" style="width:12px;height:12px;fill:currentColor"><path d="M11 1H3a2 2 0 0 0-2 2v11h2V3h8V1zm3 3H7a2 2 0 0 0-2 2v9c0 1.1.9 2 2 2h7a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 11H7V6h7v9z"/></svg>`;
    button.innerHTML = `${iconSvg}<span>${copyLabel}</span>`;
    button.setAttribute("aria-label", copyLabel);
    button.className =
      "absolute end-2 top-2 inline-flex items-center gap-1 rounded border border-[#d6d9dc] bg-white/95 px-2 py-0.5 text-[11px] font-semibold text-[#525960] transition hover:bg-[#f6f6f6] hover:text-[#232629]";
    const label = button.querySelector("span")!;
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(pre.innerText);
        label.textContent = copiedLabel;
        setTimeout(() => {
          label.textContent = copyLabel;
        }, 1600);
      } catch {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(pre);
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
    });

    pre.parentNode?.insertBefore(wrapper, pre);
    wrapper.appendChild(pre);
    wrapper.appendChild(button);
  }
}

/** Wraps rendered rich HTML and adds a scroll-capped code block style + copy button to every <pre>. */
export function CodeCopyEnhancer({ children }: { children: ReactNode }) {
  const t = useTranslations("codeBlock");
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = root.current;
    if (!container) return;
    const labels = { copy: t("copy"), copied: t("copied") };
    enhance(container, labels.copy, labels.copied);
    const observer = new MutationObserver(() => enhance(container, labels.copy, labels.copied));
    observer.observe(container, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [t]);

  return <div ref={root}>{children}</div>;
}
