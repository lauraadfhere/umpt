"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";

const ENHANCED_ATTR = "data-code-enhanced";

type Highlighter = typeof import("highlight.js/lib/common").default;
let hljsPromise: Promise<Highlighter> | null = null;
function loadHighlighter() {
  hljsPromise ??= import("highlight.js/lib/common").then((module) => module.default);
  return hljsPromise;
}

async function enhance(container: HTMLElement | null, copyLabel: string, copiedLabel: string) {
  if (!container) return;
  const targets: HTMLElement[] = [];
  for (const pre of Array.from(container.querySelectorAll("pre"))) {
    if (pre.closest(`[${ENHANCED_ATTR}]`)) continue;
    const code = pre.querySelector("code");
    targets.push((code ?? pre) as HTMLElement);
  }
  if (targets.length) {
    const hljs = await loadHighlighter();
    for (const target of targets) {
      try {
        hljs.highlightElement(target);
      } catch {
        // Highlighting is cosmetic — an unsupported language should never break rendering.
      }
    }
  }

  for (const pre of Array.from(container.querySelectorAll("pre"))) {
    if (pre.closest(`[${ENHANCED_ATTR}]`)) continue;

    const wrapper = document.createElement("div");
    wrapper.setAttribute(ENHANCED_ATTR, "true");
    wrapper.className = "code-snippet relative my-4";

    pre.style.maxHeight = "320px";
    pre.style.overflow = "auto";
    pre.style.margin = "0";
    pre.style.padding = "40px 16px 16px";
    pre.style.background = "#f6f6f6";
    pre.style.border = "1px solid #e3e6e8";
    pre.style.borderRadius = "4px";
    pre.style.color = "#2f3337";
    pre.style.fontSize = "13px";
    pre.style.lineHeight = "1.5";
    pre.style.whiteSpace = "pre";
    pre.style.fontFamily = "ui-monospace, 'Cascadia Mono', 'Segoe UI Mono', 'Liberation Mono', Menlo, Monaco, Consolas, monospace";

    const button = document.createElement("button");
    button.type = "button";
    const iconSvg =
      '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
    button.innerHTML = `${iconSvg}<span>${copyLabel}</span>`;
    button.setAttribute("aria-label", copyLabel);
    button.className =
      "absolute end-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-md border border-[#d6d9dc] bg-[#f8f9f9] px-2 py-1 text-[12px] font-medium text-[#525960] transition hover:bg-[#e9ecef] hover:text-[#232629]";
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

/** Wraps rendered rich HTML: highlights every <pre> (Stack Overflow light theme) and adds a Copy control. */
export function CodeCopyEnhancer({ children }: { children: ReactNode }) {
  const t = useTranslations("codeBlock");
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = root.current;
    if (!container) return;
    const labels = { copy: t("copy"), copied: t("copied") };
    void enhance(container, labels.copy, labels.copied);
    const observer = new MutationObserver(() => void enhance(container, labels.copy, labels.copied));
    observer.observe(container, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [t]);

  return <div ref={root}>{children}</div>;
}
