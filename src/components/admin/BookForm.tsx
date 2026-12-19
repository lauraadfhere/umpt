"use client";

/* eslint-disable @next/next/no-img-element -- cover previews point at Parse/R2 hosts */
import { Link, useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import type { AdminBook } from "@/lib/admin-books";
import { EMPTY_BOOK_DETAILS } from "@/lib/book-details";
import { uploadAdminImage, uploadBookSample } from "@/lib/client-upload";
import {
  STOREFRONT_PLATFORMS,
  parseStorefrontLinks,
  storefrontPlaceholder,
  type StorefrontLink,
  type StorefrontPlatformId,
} from "@/lib/storefront-links";
import { Panel } from "@/components/ui/SectionTitle";
import { RichTextEditor } from "@/components/admin/RichTextEditor";

const inputClass = "w-full border border-rule bg-white px-3 py-2 text-[14px] outline-none focus:border-link";
const labelClass = "mb-1 block text-[13px] font-semibold text-text";

function slugifyClient(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Wraps legacy plain-text descriptions in paragraphs so the rich editor displays them properly. */
function descriptionToHtml(text: string) {
  if (!text || /<[a-z!/]/i.test(text)) return text;
  const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return text
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => `<p>${escape(part).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function detailState(initial?: AdminBook) {
  return {
    isbn: initial?.isbn ?? "",
    description: descriptionToHtml(initial?.description ?? ""),
    pageCount: initial?.pageCount ?? "",
    readingAge: initial?.readingAge ?? "",
    language: initial?.language ?? EMPTY_BOOK_DETAILS.language,
    format: initial?.format ?? "",
    category: initial?.category ?? "",
    publishedAt: initial?.publishedAt ?? "",
    publisher: initial?.publisher ?? "",
    sampleUrl: initial?.sampleUrl ?? "",
    price: initial?.price ?? "",
    interiorImages: initial?.interiorImages ?? [],
    sampleFormat: initial?.sampleFormat ?? "",
    sampleFileUrl: initial?.sampleFileUrl ?? "",
    sampleHtml: initial?.sampleHtml ?? "",
    sampleUnits: initial?.sampleUnits ?? "",
  };
}

export function BookForm({ mode, initial }: { mode: "create" | "edit"; initial?: AdminBook }) {
  const t = useTranslations("dashboard.books");
  const tDash = useTranslations("dashboard");
  const router = useRouter();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial?.slug));
  const [authors, setAuthors] = useState(initial?.authorsText ?? "");
  const [year, setYear] = useState(initial?.year ?? "");
  const [excerpt, setExcerpt] = useState(initial?.excerpt ?? "");
  const [cover, setCover] = useState(initial?.cover ?? "");
  const [storefrontLinks, setStorefrontLinks] = useState<StorefrontLink[]>(() =>
    parseStorefrontLinks(initial?.storefrontLinks, { buyUrl: initial?.buyUrl, koboUrl: initial?.koboUrl }),
  );
  const [isNew, setIsNew] = useState(initial?.isNew ?? false);
  const [details, setDetails] = useState(detailState(initial));
  const [coverUploading, setCoverUploading] = useState(false);
  const [interiorUploading, setInteriorUploading] = useState(false);
  const [sampleUploading, setSampleUploading] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function setDetail<K extends keyof typeof details>(key: K, value: (typeof details)[K]) {
    setDetails((current) => ({ ...current, [key]: value }));
  }

  async function uploadCover(file: File) {
    setCoverUploading(true);
    setError("");
    try {
      setCover(await uploadAdminImage(file));
    } catch {
      setError(tDash("networkError"));
    } finally {
      setCoverUploading(false);
    }
  }

  async function uploadInterior(files: File[]) {
    setInteriorUploading(true);
    setError("");
    try {
      const urls: string[] = [];
      for (const file of files) {
        urls.push(await uploadAdminImage(file));
      }
      setDetails((current) => ({ ...current, interiorImages: [...current.interiorImages, ...urls].slice(0, 24) }));
    } catch {
      setError(tDash("networkError"));
    } finally {
      setInteriorUploading(false);
    }
  }

  function moveInterior(index: number, direction: -1 | 1) {
    setDetails((current) => {
      const next = [...current.interiorImages];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...current, interiorImages: next };
    });
  }

  function removeInterior(index: number) {
    setDetails((current) => ({ ...current, interiorImages: current.interiorImages.filter((_, i) => i !== index) }));
  }

  async function uploadSample(file: File) {
    setSampleUploading(true);
    setError("");
    try {
      const sample = await uploadBookSample(file);
      setDetails((current) => ({
        ...current,
        sampleFormat: sample.format,
        sampleFileUrl: sample.fileUrl ?? "",
        sampleHtml: sample.html ?? "",
        sampleUnits: String(sample.units),
      }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : tDash("networkError"));
    } finally {
      setSampleUploading(false);
    }
  }

  function removeSample() {
    setDetails((current) => ({ ...current, sampleFormat: "", sampleFileUrl: "", sampleHtml: "", sampleUnits: "" }));
  }

  function availablePlatforms(exceptIndex?: number): StorefrontPlatformId[] {
    const used = new Set(storefrontLinks.map((link, index) => (index === exceptIndex ? "" : link.platform)).filter(Boolean));
    return STOREFRONT_PLATFORMS.map((entry) => entry.id).filter((id) => !used.has(id));
  }

  function addStorefrontLink() {
    const next = availablePlatforms()[0];
    if (!next) return;
    setStorefrontLinks((current) => [...current, { platform: next, url: "" }]);
  }

  function updateStorefrontPlatform(index: number, platform: StorefrontPlatformId) {
    setStorefrontLinks((current) => current.map((link, i) => (i === index ? { ...link, platform } : link)));
  }

  function updateStorefrontUrl(index: number, url: string) {
    setStorefrontLinks((current) => current.map((link, i) => (i === index ? { ...link, url } : link)));
  }

  function removeStorefrontLink(index: number) {
    setStorefrontLinks((current) => current.filter((_, i) => i !== index));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const links = storefrontLinks.filter((link) => link.url.trim());
      const payload = { title, slug, authors, year, excerpt, cover, storefrontLinks: links, isNew, ...details };
      const response = await fetch(mode === "create" ? "/api/admin/books" : `/api/admin/books/${initial?.id}`, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; id?: string };
      if (!response.ok) {
        setError(data.error || t("saveError"));
        return;
      }
      router.push("/dashboard/books");
      router.refresh();
    } catch {
      setError(tDash("networkError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-8">
      {error && (
        <p role="alert" className="border-s-4 border-new bg-panel px-4 py-3 text-[14px] text-new">
          {error}
        </p>
      )}

      <Panel title={t("detailsTitle")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="book-title" className={labelClass}>
              {t("title")}
            </label>
            <input
              id="book-title"
              required
              maxLength={220}
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                if (!slugTouched) setSlug(slugifyClient(event.target.value));
              }}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="book-slug" className={labelClass}>
              {t("slug")}
            </label>
            <input
              id="book-slug"
              required
              value={slug}
              onChange={(event) => {
                setSlug(event.target.value);
                setSlugTouched(true);
              }}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="book-year" className={labelClass}>
              {t("year")}
            </label>
            <input id="book-year" value={year} onChange={(event) => setYear(event.target.value)} placeholder="2026" className={inputClass} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="book-authors" className={labelClass}>
              {t("authors")}
            </label>
            <input id="book-authors" value={authors} onChange={(event) => setAuthors(event.target.value)} placeholder={t("authorsHint")} className={inputClass} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="book-excerpt" className={labelClass}>
              {t("shortDescription")}
            </label>
            <textarea id="book-excerpt" rows={3} value={excerpt} onChange={(event) => setExcerpt(event.target.value)} className={inputClass} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="book-cover" className={labelClass}>
              {t("cover")}
            </label>
            <input id="book-cover" value={cover} onChange={(event) => setCover(event.target.value)} placeholder="/books/cover.webp" className={inputClass} />
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <label className="cursor-pointer bg-panel px-3 py-2 text-[13px] font-semibold text-text hover:bg-[#eee]">
                {coverUploading ? t("uploadingCover") : t("uploadCover")}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="sr-only"
                  disabled={coverUploading}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void uploadCover(file);
                    event.target.value = "";
                  }}
                />
              </label>
              {cover && <img src={cover} alt="" className="h-24 w-[72px] border border-rule object-cover" />}
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-[14px] sm:col-span-2">
            <input type="checkbox" className="size-4 accent-link" checked={isNew} onChange={(event) => setIsNew(event.target.checked)} />
            {t("markNew")}
          </label>
        </div>
      </Panel>

      <Panel title={t("interiorTitle")}>
        <p className="mb-4 text-[13px] text-muted">{t("interiorHint")}</p>
        <div className="flex flex-wrap items-center gap-3">
          <label className="cursor-pointer bg-panel px-3 py-2 text-[13px] font-semibold text-text hover:bg-[#eee]">
            {interiorUploading ? t("interiorUploading") : t("interiorUpload")}
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              disabled={interiorUploading}
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                if (files.length) void uploadInterior(files);
                event.target.value = "";
              }}
            />
          </label>
          <span className="text-[12px] text-muted">{details.interiorImages.length} / 24</span>
        </div>
        {details.interiorImages.length ? (
          <ol className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {details.interiorImages.map((url, index) => (
              <li key={`${url}-${index}`} className="border border-rule bg-white">
                <img src={url} alt={t("interiorAlt", { n: index + 1 })} className="aspect-[3/4] w-full object-cover" />
                <div className="flex items-center justify-between border-t border-rule px-1.5 py-1">
                  <span className="text-[11px] font-semibold text-muted">{index + 1}</span>
                  <span className="flex gap-0.5">
                    <button type="button" disabled={index === 0} onClick={() => moveInterior(index, -1)} aria-label={t("interiorMoveUp")} className="px-1.5 py-0.5 text-[13px] text-text hover:text-link disabled:opacity-30">←</button>
                    <button type="button" disabled={index === details.interiorImages.length - 1} onClick={() => moveInterior(index, 1)} aria-label={t("interiorMoveDown")} className="px-1.5 py-0.5 text-[13px] text-text hover:text-link disabled:opacity-30">→</button>
                    <button type="button" onClick={() => removeInterior(index)} aria-label={t("interiorRemove")} className="px-1.5 py-0.5 text-[13px] text-new hover:text-new">×</button>
                  </span>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 text-[13px] text-muted">{t("interiorEmpty")}</p>
        )}
      </Panel>

      <Panel title={t("productTitle")}>
        <p className="mb-4 text-[13px] text-muted">{t("productHint")}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <p className={labelClass}>{t("storefrontLinks")}</p>
            <p className="mb-3 text-[12px] text-muted">{t("storefrontLinksHint")}</p>
            <div className="space-y-3">
              {storefrontLinks.map((link, index) => {
                const options = [
                  STOREFRONT_PLATFORMS.find((entry) => entry.id === link.platform)!,
                  ...STOREFRONT_PLATFORMS.filter((entry) => availablePlatforms(index).includes(entry.id)),
                ].filter((entry, i, list) => list.findIndex((item) => item.id === entry.id) === i);
                return (
                  <div key={`${link.platform}-${index}`} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <label className="sr-only" htmlFor={`book-store-platform-${index}`}>
                      {t("storefrontPlatform")}
                    </label>
                    <select
                      id={`book-store-platform-${index}`}
                      value={link.platform}
                      onChange={(event) => updateStorefrontPlatform(index, event.target.value as StorefrontPlatformId)}
                      className={`${inputClass} sm:max-w-[180px]`}
                    >
                      {options.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.label}
                        </option>
                      ))}
                    </select>
                    <label className="sr-only" htmlFor={`book-store-url-${index}`}>
                      {t("storefrontUrl")}
                    </label>
                    <input
                      id={`book-store-url-${index}`}
                      type="url"
                      inputMode="url"
                      maxLength={500}
                      placeholder={storefrontPlaceholder(link.platform)}
                      value={link.url}
                      onChange={(event) => updateStorefrontUrl(index, event.target.value)}
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => removeStorefrontLink(index)}
                      className="shrink-0 px-3 py-2 text-[13px] font-semibold text-new hover:underline"
                    >
                      {t("storefrontRemove")}
                    </button>
                  </div>
                );
              })}
            </div>
            {availablePlatforms().length ? (
              <button
                type="button"
                onClick={addStorefrontLink}
                className="mt-3 border border-rule bg-panel px-3 py-2 text-[13px] font-semibold text-text hover:border-link hover:text-link"
              >
                {t("storefrontAdd")}
              </button>
            ) : null}
            {!storefrontLinks.length ? <p className="mt-2 text-[13px] text-muted">{t("storefrontEmpty")}</p> : null}
          </div>
          <div>
            <label htmlFor="book-isbn" className={labelClass}>
              {t("isbn")}
            </label>
            <input id="book-isbn" value={details.isbn} onChange={(event) => setDetail("isbn", event.target.value)} placeholder="978-3-16-148410-0" className={inputClass} />
          </div>
          <div>
            <label htmlFor="book-format" className={labelClass}>
              {t("format")}
            </label>
            <input id="book-format" value={details.format} onChange={(event) => setDetail("format", event.target.value)} placeholder="Kindle Edition" className={inputClass} />
          </div>
          <div>
            <label htmlFor="book-price" className={labelClass}>
              {t("price")}
            </label>
            <input id="book-price" value={details.price} onChange={(event) => setDetail("price", event.target.value)} placeholder="$3.70" className={inputClass} />
          </div>
          <div>
            <label htmlFor="book-pages" className={labelClass}>
              {t("pageCount")}
            </label>
            <input id="book-pages" value={details.pageCount} onChange={(event) => setDetail("pageCount", event.target.value)} placeholder="216" className={inputClass} />
          </div>
          <div>
            <label htmlFor="book-reading-age" className={labelClass}>
              {t("readingAge")}
            </label>
            <input id="book-reading-age" value={details.readingAge} onChange={(event) => setDetail("readingAge", event.target.value)} placeholder="8 - 17 years" className={inputClass} />
          </div>
          <div>
            <label htmlFor="book-language" className={labelClass}>
              {t("language")}
            </label>
            <input id="book-language" value={details.language} onChange={(event) => setDetail("language", event.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="book-category" className={labelClass}>
              {t("category")}
            </label>
            <input id="book-category" value={details.category} onChange={(event) => setDetail("category", event.target.value)} placeholder="Health, Fitness & Dieting" className={inputClass} />
            <p className="mt-1 text-[12px] text-muted">{t("categoryGroupHint")}</p>
          </div>
          <div>
            <label htmlFor="book-published" className={labelClass}>
              {t("publishedAt")}
            </label>
            <input id="book-published" value={details.publishedAt} onChange={(event) => setDetail("publishedAt", event.target.value)} placeholder="November 15, 2026" className={inputClass} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="book-publisher" className={labelClass}>
              {t("publisher")}
            </label>
            <input id="book-publisher" value={details.publisher} onChange={(event) => setDetail("publisher", event.target.value)} className={inputClass} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="book-sample" className={labelClass}>
              {t("sampleUrl")}
            </label>
            <input
              id="book-sample"
              type="url"
              value={details.sampleUrl}
              onChange={(event) => setDetail("sampleUrl", event.target.value)}
              placeholder="https://…"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2 border border-rule bg-white px-4 py-3">
            <p className="text-[13px] font-semibold text-text">{t("sampleFileTitle")}</p>
            <p className="mt-0.5 text-[12px] text-muted">{t("sampleFileHint")}</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label className="cursor-pointer border border-rule bg-panel px-4 py-2 text-[13px] font-semibold text-text hover:border-link hover:text-link">
                {sampleUploading ? t("sampleUploading") : t("sampleUpload")}
                <input
                  type="file"
                  accept=".pdf,.epub,application/pdf,application/epub+zip"
                  className="sr-only"
                  disabled={sampleUploading}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void uploadSample(file);
                    event.target.value = "";
                  }}
                />
              </label>
              {details.sampleFormat ? (
                <>
                  <span className="text-[13px] text-edition">
                    {details.sampleFormat === "pdf"
                      ? t("sampleReadyPdf", { count: Number(details.sampleUnits) || 5 })
                      : t("sampleReadyEpub", { count: Number(details.sampleUnits) || 5 })}
                  </span>
                  {details.sampleFileUrl ? (
                    <a href={details.sampleFileUrl} target="_blank" rel="noopener noreferrer" className="text-[13px] font-semibold text-link hover:underline">
                      {t("sampleView")}
                    </a>
                  ) : null}
                  <button type="button" onClick={removeSample} className="text-[13px] font-semibold text-new hover:underline">
                    {t("sampleRemove")}
                  </button>
                </>
              ) : (
                <span className="text-[13px] text-muted">{t("sampleEmpty")}</span>
              )}
            </div>
          </div>
          <div className="sm:col-span-2">
            <RichTextEditor
              id="book-description"
              label={t("longDescription")}
              placeholder={t("longDescriptionHint")}
              value={details.description}
              onChange={(html) => setDetail("description", html)}
              smartPaste
            />
          </div>
        </div>
      </Panel>

      <div className="flex flex-wrap gap-3">
        {mode === "edit" && initial?.slug ? (
          <Link href={`/books/${initial.slug}`} className="border border-rule px-5 py-2.5 text-[14px] font-semibold text-text hover:border-link hover:text-link">
            {t("viewPublic")}
          </Link>
        ) : null}
        <button type="submit" disabled={busy} className="bg-link px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-link-hover disabled:opacity-60">
          {busy ? t("saving") : mode === "create" ? t("create") : t("save")}
        </button>
      </div>
    </form>
  );
}