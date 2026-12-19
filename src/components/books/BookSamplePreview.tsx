import { getTranslations } from "next-intl/server";
import { sanitizeRichText } from "@/lib/richtext";
import { splitSamplePages } from "@/lib/book-sample-pages";
import { bookReaderLabels } from "@/lib/reader-labels";
import { primaryPurchaseUrl, type StorefrontLink } from "@/lib/storefront-links";
import { BookReaderLauncher } from "@/components/books/BookReaderLauncher";

type Props = {
  locale: string;
  slug: string;
  format: string;
  fileUrl: string;
  html: string;
  units: string;
  bookTitle: string;
  buyUrl?: string;
  koboUrl?: string;
  storefrontLinks?: StorefrontLink[];
};

type ReaderLauncherProps = {
  locale: string;
  slug: string;
  format: string;
  fileUrl: string;
  html: string;
  bookTitle: string;
  purchaseUrl: string;
  label: string;
};

async function ReaderLauncherLink({ locale, slug, format, fileUrl, html, bookTitle, purchaseUrl, label }: ReaderLauncherProps) {
  const t = await getTranslations("books.detail");
  return (
    <BookReaderLauncher
      variant="link"
      locale={locale}
      slug={slug}
      title={bookTitle}
      format={format}
      fileUrl={fileUrl}
      pages={splitSamplePages(html)}
      buyUrl={purchaseUrl}
      labels={bookReaderLabels(t, bookTitle)}
      triggerLabel={label}
    />
  );
}

/** Free preview block: readers see only the truncated sample, then a purchase call-to-action. */
export async function BookSamplePreview({ locale, slug, format, fileUrl, html, units, bookTitle, buyUrl, koboUrl, storefrontLinks }: Props) {
  const t = await getTranslations("books.detail");
  const purchaseUrl = primaryPurchaseUrl(storefrontLinks ?? [], buyUrl, koboUrl);
  const pageCount = Number(units) || 0;

  if (format === "pdf" && fileUrl) {
    return (
      <section aria-labelledby="book-sample-heading" className="mt-10 border-t border-rule pt-8 sm:mt-12 sm:pt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="book-sample-heading" className="text-[22px] font-semibold text-text sm:text-[25px]">
            {t("previewTitle")}
          </h2>
          <ReaderLauncherLink
            locale={locale}
            slug={slug}
            format={format}
            fileUrl={fileUrl}
            html={html}
            bookTitle={bookTitle}
            purchaseUrl={purchaseUrl}
            label={t("openReader")}
          />
        </div>
        <p className="mt-1 text-[14px] text-muted">
          {pageCount ? t("previewPages", { count: pageCount }) : t("previewHint")}
        </p>
        <div className="mt-5 border border-rule bg-panel">
          <iframe
            src={fileUrl.startsWith("http://") ? `https://${fileUrl.slice("http://".length)}` : fileUrl}
            title={t("previewFrameTitle", { title: bookTitle })}
            className="h-[75vh] min-h-[480px] w-full bg-white"
          />
        </div>
        <PurchaseCta purchaseUrl={purchaseUrl} />
      </section>
    );
  }

  if (format === "epub" && html) {
    const safeHtml = sanitizeRichText(html).html;
    if (!safeHtml) return null;
    return (
      <section aria-labelledby="book-sample-heading" className="mt-10 border-t border-rule pt-8 sm:mt-12 sm:pt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="book-sample-heading" className="text-[22px] font-semibold text-text sm:text-[25px]">
            {t("previewTitle")}
          </h2>
          <ReaderLauncherLink
            locale={locale}
            slug={slug}
            format={format}
            fileUrl={fileUrl}
            html={html}
            bookTitle={bookTitle}
            purchaseUrl={purchaseUrl}
            label={t("openReader")}
          />
        </div>
        <p className="mt-1 text-[14px] text-muted">
          {pageCount ? t("previewSections", { count: pageCount }) : t("previewHint")}
        </p>
        <div
          className="site-rich mt-5 break-words border border-rule bg-white px-5 py-6 text-[15px] leading-7 text-text sm:px-8 [&_a]:text-link [&_a]:underline hover:[&_a]:text-link-hover [&_blockquote]:border-s-2 [&_blockquote]:border-rule [&_blockquote]:ps-4 [&_h1]:mt-6 [&_h1]:text-[22px] [&_h1]:font-semibold [&_h2]:mt-6 [&_h2]:text-[19px] [&_h2]:font-semibold [&_h3]:mt-5 [&_h3]:text-[17px] [&_h3]:font-semibold [&_hr]:my-6 [&_hr]:border-rule [&_li]:my-1 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:ps-6 [&_p]:mt-3 [&_p:first-child]:mt-0 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:ps-6"
          dangerouslySetInnerHTML={{ __html: safeHtml }}
        />
        <PurchaseCta purchaseUrl={purchaseUrl} />
      </section>
    );
  }

  return null;
}

async function PurchaseCta({ purchaseUrl }: { purchaseUrl: string }) {
  const t = await getTranslations("books.detail");
  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border border-rule bg-panel px-5 py-4">
      <p className="text-[15px] font-semibold text-text">{t("previewEnd")}</p>
      {purchaseUrl ? (
        <a
          href={purchaseUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-link px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-link-hover"
        >
          {t("buyNow")}
        </a>
      ) : (
        <span className="text-[13px] text-muted">{t("noBuyLink")}</span>
      )}
    </div>
  );
}
