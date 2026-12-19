"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { sanitizeRichText } from "@/lib/richtext";

type ToolItem = { command: string; caption: string; content: ReactNode; value?: string; prompt?: string };

const icon = (path: string) => (
  <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={path} />
  </svg>
);

/** Extracts the embed URL from YouTube or Vimeo links; returns null for other hosts. */
export function toEmbedUrl(input: string): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./, "");
  if (host === "youtu.be") {
    const id = url.pathname.slice(1).split("/")[0];
    return /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "youtube.com" || host === "m.youtube.com") {
    const id = url.searchParams.get("v") ?? url.pathname.match(/\/(?:embed|shorts)\/([\w-]{11})/)?.[1] ?? "";
    return /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "vimeo.com") {
    const id = url.pathname.match(/\/(\d+)/)?.[1];
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  return null;
}

type Props = {
  id: string;
  label?: string;
  placeholder: string;
  value: string;
  onChange: (html: string) => void;
  size?: "default" | "compact";
  smartPaste?: boolean;
  uploadImage?: (file: File) => Promise<string>;
  uploadVideo?: (file: File) => Promise<string>;
};

type SelectionPosition = { top: number; left: number };
type PendingUpload = "image" | "file" | "video";

function normalizeOfficeHtml(html: string) {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  parsed.querySelectorAll("script,style,meta,link,head,object,embed").forEach((node) => node.remove());

  for (const element of Array.from(parsed.body.querySelectorAll<HTMLElement>("p,div"))) {
    const heading = /\bMsoHeading([1-9])\b/i.exec(element.className);
    const outline = /mso-outline-level\s*:\s*(\d+)/i.exec(element.getAttribute("style") ?? "");
    const level = Number(heading?.[1] ?? outline?.[1] ?? 0);
    const title = /\bMsoTitle\b/i.test(element.className);
    if (level || title) {
      const tag = level <= 1 ? "h2" : level === 2 ? "h3" : "h4";
      const replacement = parsed.createElement(tag);
      replacement.innerHTML = element.innerHTML;
      replacement.setAttribute("style", element.getAttribute("style") ?? "");
      element.replaceWith(replacement);
    }
  }

  for (const font of Array.from(parsed.body.querySelectorAll("font"))) {
    const span = parsed.createElement("span");
    const color = font.getAttribute("color");
    const face = font.getAttribute("face");
    const size = font.getAttribute("size");
    if (color) span.style.color = color;
    if (face) span.style.fontFamily = face;
    if (size && /^\d$/.test(size)) span.style.fontSize = `${8 + Number(size) * 2}pt`;
    span.innerHTML = font.innerHTML;
    font.replaceWith(span);
  }

  for (const paragraph of Array.from(parsed.body.querySelectorAll("p"))) {
    if (!/MsoListParagraph/i.test(paragraph.className) && !/mso-list\s*:/i.test(paragraph.getAttribute("style") ?? "")) continue;
    const marker = Array.from(paragraph.querySelectorAll("span")).find((span) => /mso-list\s*:\s*ignore/i.test(span.getAttribute("style") ?? ""));
    const ordered = /^\s*\d+[.)]/.test(marker?.textContent ?? "");
    marker?.remove();
    const tag = ordered ? "ol" : "ul";
    let list = paragraph.previousElementSibling;
    if (!list || list.tagName.toLowerCase() !== tag) {
      list = parsed.createElement(tag);
      paragraph.before(list);
    }
    const item = parsed.createElement("li");
    item.innerHTML = paragraph.innerHTML;
    list.append(item);
    paragraph.remove();
  }

  return parsed.body;
}

export function RichTextEditor({ id, label, placeholder, value, onChange, size = "default", smartPaste = false, uploadImage, uploadVideo }: Props) {
  const t = useTranslations("dashboard.editor");
  const editor = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const wordFileInput = useRef<HTMLInputElement>(null);
  const wordRange = useRef<Range | null>(null);
  const [pending, setPending] = useState<PendingUpload | null>(null);
  const [notice, setNotice] = useState("");
  const [selectionPosition, setSelectionPosition] = useState<SelectionPosition | null>(null);

  // Seed once so the caret is not reset on every keystroke.
  useEffect(() => {
    if (editor.current && editor.current.innerHTML !== value) editor.current.innerHTML = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function updateSelectionPosition() {
      const selection = window.getSelection();
      const editorNode = editor.current;
      if (
        !selection ||
        selection.isCollapsed ||
        !selection.anchorNode ||
        !selection.focusNode ||
        !editorNode?.contains(selection.anchorNode) ||
        !editorNode.contains(selection.focusNode) ||
        !selection.rangeCount
      ) {
        setSelectionPosition(null);
        return;
      }

      const rect = selection.getRangeAt(0).getBoundingClientRect();
      if (!rect.width && !rect.height) {
        setSelectionPosition(null);
        return;
      }
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        setSelectionPosition(null);
        return;
      }

      const toolbarHalfWidth = Math.min(94, Math.max(0, window.innerWidth / 2 - 8));
      const center = rect.left + rect.width / 2;
      const left = Math.min(window.innerWidth - toolbarHalfWidth - 8, Math.max(toolbarHalfWidth + 8, center));
      const top = rect.top >= 48 ? rect.top - 42 : rect.bottom + 8;
      setSelectionPosition((current) => (current?.top === top && current.left === left ? current : { top, left }));
    }

    document.addEventListener("selectionchange", updateSelectionPosition);
    window.addEventListener("resize", updateSelectionPosition);
    window.addEventListener("scroll", updateSelectionPosition, true);
    return () => {
      document.removeEventListener("selectionchange", updateSelectionPosition);
      window.removeEventListener("resize", updateSelectionPosition);
      window.removeEventListener("scroll", updateSelectionPosition, true);
    };
  }, []);

  function sync() {
    onChange(editor.current?.innerHTML ?? "");
  }

  function escape(text: string) {
    return text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function insertHtml(html: string) {
    editor.current?.focus();
    document.execCommand("insertHTML", false, html);
    sync();
  }

  async function uploadFile(file: File, kind: PendingUpload) {
    if (kind === "video") {
      if (uploadVideo) return uploadVideo(file);
      const { uploadAdminVideo } = await import("@/lib/client-upload");
      return uploadAdminVideo(file);
    }
    if (uploadImage) return uploadImage(file);
    const { uploadAdminImage } = await import("@/lib/client-upload");
    return uploadAdminImage(file);
  }

  const groups: ToolItem[][] = [
    [
      { command: "bold", caption: t("bold"), content: <span className="text-[15px] font-bold">B</span> },
      { command: "italic", caption: t("italic"), content: <span className="text-[15px] italic">I</span> },
      { command: "underline", caption: t("underline"), content: <span className="text-[15px] underline">U</span> },
    ],
    [
      { command: "formatBlock", value: "pre", caption: t("code"), content: icon("M16 18l6-6-6-6M8 6l-6 6 6 6") },
      { command: "formatBlock", value: "blockquote", caption: t("quote"), content: icon("M7 17h3l2-4V7H6v6h3M14 17h3l2-4V7h-6v6h3") },
    ],
    [{ command: "createLink", caption: t("link"), prompt: "https://", content: icon("M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1") }],
    [
      { command: "insertUnorderedList", caption: t("bulleted"), content: icon("M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01") },
      { command: "insertOrderedList", caption: t("numbered"), content: icon("M10 6h11M10 12h11M10 18h11M4 4v4M3 8h2M3 14h2l-2 3h2") },
    ],
    [
      { command: "formatBlock", value: "h3", caption: t("heading"), content: <span className="text-[13px] font-bold">H</span> },
      { command: "formatBlock", value: "h2", caption: t("headingLarge"), content: <span className="text-[13px] font-bold">H2</span> },
    ],
    [
      { command: "insertImage", caption: t("image"), content: icon("M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M9 9h.01") },
      { command: "insertVideo", caption: t("video"), content: icon("M4 6h12v12H4zM16 10l5-3v10l-5-3") },
      ...(uploadVideo ? [{ command: "uploadVideo", caption: t("uploadVideo"), content: icon("M5 4h14v16H5zM10 9l5 3-5 3z") }] : []),
      { command: "insertButton", caption: t("button"), content: icon("M4 9h16v6H4zM8 12h8") },
      { command: "insertTable", caption: t("table"), content: icon("M3 4h18v16H3zM3 10h18M3 15h18M9 4v16M15 4v16") },
    ],
    ...(smartPaste
      ? [[{ command: "importWord", caption: t("importWord"), content: icon("M4 3h11l5 5v13H4zM14 3v6h6M8 13h8M8 17h8") }]]
      : []),
    [{ command: "removeFormat", caption: t("clear"), content: icon("M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3") }],
  ];
  const selectionTools = [...groups[0], ...groups[2]];

  function run(item: ToolItem) {
    setNotice("");
    if (item.command === "importWord") {
      const selection = window.getSelection();
      wordRange.current = selection?.rangeCount && editor.current?.contains(selection.anchorNode) ? selection.getRangeAt(0).cloneRange() : null;
      wordFileInput.current?.click();
    } else if (item.command === "createLink") {
      editor.current?.focus();
      const url = window.prompt(item.caption, item.prompt ?? "https://");
      if (!url || !/^https?:\/\//i.test(url.trim())) return;
      document.execCommand("createLink", false, url.trim());
      sync();
    } else if (item.command === "insertImage" || item.command === "insertFile" || item.command === "uploadVideo") {
      setPending(item.command === "insertImage" ? "image" : item.command === "uploadVideo" ? "video" : "file");
      fileInput.current?.click();
    } else if (item.command === "insertVideo") {
      editor.current?.focus();
      const url = window.prompt(t("videoPrompt"), "https://");
      if (!url) return;
      const embed = toEmbedUrl(url);
      if (!embed) {
        setNotice(t("videoOnly"));
        return;
      }
      insertHtml(`<iframe src="${escape(embed)}"></iframe><p></p>`);
    } else if (item.command === "insertButton") {
      editor.current?.focus();
      const text = window.prompt(t("buttonText"), t("buttonDefault"));
      if (!text?.trim()) return;
      const url = window.prompt(t("buttonLink"), "https://");
      if (!url || !/^https?:\/\//i.test(url.trim())) {
        setNotice(t("buttonLinkInvalid"));
        return;
      }
      insertHtml(`<p><a href="${escape(url.trim())}" data-variant="button">${escape(text.trim())}</a></p>`);
    } else if (item.command === "insertTable") {
      const columns = Math.min(6, Math.max(1, Number(window.prompt(t("tableColumns"), "3")) || 0));
      const rows = Math.min(20, Math.max(1, Number(window.prompt(t("tableRows"), "2")) || 0));
      if (!columns || !rows) return;
      const head = `<tr>${"<th>Heading</th>".repeat(columns)}</tr>`;
      const body = `<tr>${"<td>Cell</td>".repeat(columns)}</tr>`.repeat(rows);
      insertHtml(`<table><thead>${head}</thead><tbody>${body}</tbody></table><p></p>`);
    } else if (item.value) {
      editor.current?.focus();
      const currentBlock = document.queryCommandValue("formatBlock").replace(/[<>]/g, "").toLowerCase();
      if (item.command === "formatBlock" && item.value === currentBlock) {
        document.execCommand("formatBlock", false, "p");
      } else {
        document.execCommand(item.command, false, item.value);
      }
      sync();
    } else {
      editor.current?.focus();
      document.execCommand(item.command, false);
      sync();
    }
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    const kind = pending;
    event.target.value = "";
    setPending(null);
    if (!file || !kind) return;
    try {
      const url = await uploadFile(file, kind);
      if (kind === "image") insertHtml(`<figure><img src="${escape(url)}" alt="${escape(file.name)}"></figure>`);
      else if (kind === "video") insertHtml(`<video src="${escape(url)}" controls preload="metadata"></video><p></p>`);
      else insertHtml(`<p><a href="${escape(url)}" data-variant="button">Download ${escape(file.name)}</a></p>`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t("uploadFailed"));
    }
  }

  async function handleWordFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!/\.docx$/i.test(file.name) || file.size > 25 * 1024 * 1024) {
      setNotice(t("wordFileInvalid"));
      return;
    }

    setNotice("");
    try {
      const mammoth = (await import("mammoth")).default;
      const result = await mammoth.convertToHtml(
        { arrayBuffer: await file.arrayBuffer() },
        { convertImage: mammoth.images.dataUri },
      );
      const imported = normalizeOfficeHtml(result.value);
      for (const image of Array.from(imported.querySelectorAll("img"))) {
        const source = image.getAttribute("src") ?? "";
        if (!/^data:image\//i.test(source)) continue;
        const blob = await fetch(source).then((response) => response.blob());
        image.src = await uploadFile(new File([blob], image.alt || "word-image", { type: blob.type }), "image");
      }

      const safeHtml = sanitizeRichText(imported.innerHTML, { preserveStyles: true }).html;
      if (!safeHtml) throw new Error(t("wordFileEmpty"));
      insertAtRange(safeHtml, wordRange.current);
      wordRange.current = null;
      if (result.messages.some((message) => message.type === "warning")) setNotice(t("wordImportWarning"));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t("uploadFailed"));
    }
  }

  function insertAtRange(html: string, savedRange: Range | null) {
    const editorNode = editor.current;
    if (!editorNode) return;
    editorNode.focus();
    const selection = window.getSelection();
    if (!selection) return;
    const range = savedRange && editorNode.contains(savedRange.commonAncestorContainer) ? savedRange : document.createRange();
    if (range !== savedRange) {
      range.selectNodeContents(editorNode);
      range.collapse(false);
    }
    selection.removeAllRanges();
    selection.addRange(range);
    range.deleteContents();
    const fragment = range.createContextualFragment(html);
    const lastNode = fragment.lastChild;
    range.insertNode(fragment);
    if (lastNode) {
      range.setStartAfter(lastNode);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    sync();
  }

  async function paste(event: React.ClipboardEvent<HTMLDivElement>) {
    const clipboard = event.clipboardData;
    const html = smartPaste ? clipboard.getData("text/html") : "";
    if (!html) {
      event.preventDefault();
      document.execCommand("insertText", false, clipboard.getData("text/plain"));
      sync();
      return;
    }

    event.preventDefault();
    setNotice("");
    const selection = window.getSelection();
    const savedRange = selection?.rangeCount && editor.current?.contains(selection.anchorNode) ? selection.getRangeAt(0).cloneRange() : null;
    const pasted = normalizeOfficeHtml(html);
    const clipboardImagesByKey = new Map<string, File>();
    for (const file of Array.from(clipboard.files)) {
      if (file.type.startsWith("image/")) clipboardImagesByKey.set(`${file.name}:${file.size}:${file.lastModified}`, file);
    }
    for (const item of Array.from(clipboard.items)) {
      if (item.kind !== "file") continue;
      const file = item.getAsFile();
      if (file?.type.startsWith("image/")) clipboardImagesByKey.set(`${file.name}:${file.size}:${file.lastModified}`, file);
    }
    const clipboardImages = Array.from(clipboardImagesByKey.values());
    let nextImage = 0;
    const images = Array.from(pasted.querySelectorAll("img"));

    try {
      for (const image of images) {
        const source = image.getAttribute("src") ?? "";
        let file: File | undefined;
        if (/^data:image\//i.test(source)) {
          const blob = await fetch(source).then((response) => response.blob());
          file = new File([blob], image.alt || "pasted-image", { type: blob.type });
        } else if (/^(?:file:|cid:|blob:)/i.test(source)) {
          file = clipboardImages[nextImage];
          nextImage += 1;
        }
        if (file) image.src = await uploadFile(file, "image");
        else if (/^(?:file:|cid:|blob:|data:)/i.test(source)) image.remove();
      }

      if (images.length === 0 && clipboardImages.length) {
        for (const file of clipboardImages) {
          const figure = pasted.ownerDocument.createElement("figure");
          const image = pasted.ownerDocument.createElement("img");
          image.src = await uploadFile(file, "image");
          image.alt = file.name;
          figure.append(image);
          pasted.append(figure);
        }
      }

      const safeHtml = sanitizeRichText(pasted.innerHTML, { preserveStyles: true }).html;
      if (safeHtml) insertAtRange(safeHtml, savedRange);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t("pasteUploadFailed"));
    }
  }

  const editorClass =
    size === "compact"
      ? "rich-editor min-h-[7.5rem] w-full px-3 py-2.5 text-[18px] leading-[1.55] text-text outline-none empty:before:text-muted empty:before:content-[attr(data-placeholder)] sm:min-h-24 sm:text-[15px]"
      : "rich-editor min-h-44 w-full px-3 py-3 text-[15px] leading-7 text-text outline-none empty:before:text-muted empty:before:content-[attr(data-placeholder)]";

  return (
    <>
    <div>
      {label ? (
        <label className="mb-1 block text-[13px] font-semibold text-text" htmlFor={id}>
          {label}
        </label>
      ) : null}
      <div className={`overflow-hidden border border-rule bg-white focus-within:border-link ${label ? "mt-1" : ""}`}>
        <div role="toolbar" aria-label={t("toolbar")} className="flex flex-wrap items-center gap-y-1 border-b border-rule bg-panel-head px-2 py-1.5">
          {groups.map((group, groupIndex) => (
            <div key={groupIndex} className="flex items-center gap-0.5 border-e border-rule px-1.5 last:border-e-0">
              {group.map((item) => (
                <button
                  key={`${item.command}-${item.value ?? ""}-${item.caption}`}
                  type="button"
                  title={item.caption}
                  aria-label={item.caption}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => run(item)}
                  className="flex h-7 min-w-7 items-center justify-center px-1.5 text-muted transition hover:bg-white hover:text-text"
                >
                  {item.content}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div
          id={id}
          ref={editor}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={label ?? placeholder}
          data-placeholder={placeholder}
          onInput={sync}
          onPaste={paste}
          className={editorClass}
        />
        {notice ? (
          <p role="alert" className="border-t border-new/30 bg-[#fdf2f2] px-3 py-2 text-[13px] text-new">
            {notice}
          </p>
        ) : null}
        <input
          ref={fileInput}
          type="file"
          accept={
            pending === "image"
              ? "image/jpeg,image/png,image/webp,image/gif"
              : pending === "video"
                ? "video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                : "application/pdf,image/jpeg,image/png,image/webp,image/gif"
          }
          className="hidden"
          onChange={handleFile}
        />
        <input
          ref={wordFileInput}
          type="file"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={handleWordFile}
        />
      </div>
    </div>
    {selectionPosition ? (
      <div
        role="toolbar"
        aria-label={t("toolbar")}
        className="fixed z-50 flex -translate-x-1/2 items-center gap-0.5 border border-rule bg-white p-1 text-text shadow-[0_3px_12px_rgba(0,0,0,0.18)]"
        style={{ top: selectionPosition.top, left: selectionPosition.left }}
      >
        {selectionTools.map((item) => (
          <button
            key={`selection-${item.command}-${item.caption}`}
            type="button"
            title={item.caption}
            aria-label={item.caption}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => run(item)}
            className="flex h-8 min-w-8 items-center justify-center px-1.5 text-muted transition hover:bg-panel hover:text-text"
          >
            {item.content}
          </button>
        ))}
      </div>
    ) : null}
    </>
  );
}
