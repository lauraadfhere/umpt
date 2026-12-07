import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { getBookBySlug } from "@/lib/catalog";
import { sanitizeRichText } from "@/lib/richtext";
import { BookReader } from "@/components/books/BookReader";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const book = await getBookBySlug(slug).catch(() => null);
  return { title: book ? `${book.title} — Preview` : "Preview", robots: { index: false } };
}

export default async function BookReadPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("books.detail");
  const book = await getBookBySlug(slug).catch(() => null);
  if (!book) notFound();

  const pages =
    book.sampleFormat === "epub" && book.sampleHtml
      ? sanitizeRichText(book.sampleHtml)
          .html.split(/<hr\s*\/?>/i)
          .map((part) => part.trim())
          .filter(Boolean)
      : [];

  return (
    <div className="flex min-h-screen flex-col bg-[#1a1a1a]">
      <BookReader
        locale={locale}
        slug={book.slug}
        title={book.title}
        format={book.sampleFormat}
        fileUrl={book.sampleFileUrl}
        pages={pages}
        buyUrl={book.buyUrl || book.koboUrl || ""}
        labels={{
          backToBook: t("readerBack"),
          prevPage: t("readerPrev"),
          nextPage: t("readerNext"),
          pageOf: t("readerPageOf", { current: "{current}", total: "{total}" }),
          previewEnd: t("previewEnd"),
          buyNow: t("buyNow"),
          noBuyLink: t("noBuyLink"),
          fontIncrease: t("readerFontIncrease"),
          fontDecrease: t("readerFontDecrease"),
          noPreview: t("readerNoPreview"),
          pdfFrame: t("previewFrameTitle", { title: book.title }),
        }}
      />
    </div>
  );
}
