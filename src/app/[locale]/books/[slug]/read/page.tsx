import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { getBookBySlug } from "@/lib/catalog";
import { splitSamplePages } from "@/lib/book-sample-pages";
import { bookReaderLabels } from "@/lib/reader-labels";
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

  const pages = book.sampleFormat === "epub" ? splitSamplePages(book.sampleHtml) : [];

  return (
    <div className="flex min-h-screen flex-col bg-[#1a1a1a]">
      <BookReader
        locale={locale}
        slug={book.slug}
        title={book.title}
        format={book.sampleFormat}
        fileUrl={book.sampleFileUrl}
        pages={pages}
        buyUrl={book.storefrontLinks?.[0]?.url || book.buyUrl || book.koboUrl || ""}
        labels={bookReaderLabels(t, book.title)}
      />
    </div>
  );
}
