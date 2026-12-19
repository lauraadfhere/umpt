"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";

const ENHANCED_ATTR = "data-code-enhanced";

function enhance(container: HTMLElement | null, copyLabel: string, copiedLabel: string) {
  if (!container) return;
  for (const pre of Array.from(container.querySelectorAll("pre"))) {
    if (pre.closest(`[${ENHANCED_ATTR}]`)) continue;

    const wrapper = document.createElement("div");
    wrapper.setAttribute(ENHANCED_ATTR, "true");
    wrapper.className = "code-snippet relative my-4";

    pre.style.maxHeight = "";
    pre.style.overflow = "auto";
    pre.style.margin = "0";
    pre.style.padding = "40px 16px 16px";
    pre.style.background = "#f6f8fa";
    pre.style.border = "1px solid #e5e7eb";
    pre.style.borderRadius = "8px";
    pre.style.color = "#1f2328";
    pre.style.fontSize = "13.5px";
    pre.style.lineHeight = "1.55";
    pre.style.whiteSpace = "pre";
    pre.style.fontFamily = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

    const button = document.createElement("button");
    button.type = "button";
    const iconSvg =
      '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
    button.innerHTML = `${iconSvg}<span>${copyLabel}</span>`;
    button.setAttribute("aria-label", copyLabel);
    button.className =
      "absolute end-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-md border-0 bg-transparent px-2 py-1 text-[12px] font-medium text-[#6b7280] transition hover:bg-black/5 hover:text-[#111827]";
    const label = button.querySelector("span")!;
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(pre.innerText);
        label.textContent = copiedLabel;
        button.setAttribute("aria-label", copiedLabel);
        setTimeout(() => {
          label.textContent = copyLabel;
          button.setAttribute("aria-label", copyLabel);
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

/** Wraps rendered rich HTML and adds ChatGPT-style code blocks with a Copy control on every <pre>. */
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
