import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getBooks } from "@/lib/catalog";
import { pageMetadata } from "@/lib/seo";
import { PageShell } from "@/components/layout/PageShell";
import { BooksSection } from "@/components/books/BooksSection";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string | string[]; author?: string | string[]; isbn?: string | string[] }>;
};

function queryValue(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value ?? "").trim().slice(0, 200);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "books" });
  const metadata = pageMetadata({ locale, path: "/books", title: t("heroTitle"), description: t("metaDescription") });
  return {
    ...metadata,
    title: { absolute: t("heroTitle") },
    openGraph: { ...metadata.openGraph, siteName: "MARKET" },
    twitter: { ...metadata.twitter, title: t("heroTitle") },
  };
}

export default async function BooksPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("books");
  const [catalog, filters] = await Promise.all([getBooks(), searchParams]);
  const q = queryValue(filters.q);
  const author = queryValue(filters.author);
  const isbn = queryValue(filters.isbn);
  const normaliseIsbn = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const queryLower = q.toLowerCase();
  const authorLower = author.toLowerCase();
  const isbnQuery = normaliseIsbn(isbn);
  const textIsbnQuery = normaliseIsbn(q);
  const books = catalog.books.filter((book) => {
    const matchesQuery =
      !q ||
      book.title.toLowerCase().includes(queryLower) ||
      book.authors.some((name) => name.toLowerCase().includes(queryLower)) ||
      (textIsbnQuery.length > 0 && normaliseIsbn(book.isbn).includes(textIsbnQuery));
    const matchesAuthor = !author || book.authors.some((name) => name.toLowerCase().includes(authorLower));
    const matchesIsbn = !isbnQuery || normaliseIsbn(book.isbn).includes(isbnQuery);
    return matchesQuery && matchesAuthor && matchesIsbn;
  });

  return (
    <PageShell
      active="books"
      hero={{
        title: t("heroTitle"),
        description: t("metaDescription"),
        search: {
          action: `/${locale}/books`,
          placeholder: t("heroSearch"),
          defaultValue: q,
          authorValue: author,
          isbnValue: isbn,
        },
        variant: "books",
      }}
      breadcrumbs={[]}
    >
      <BooksSection books={books} title={t("allTitle")} hasFilters={Boolean(q || author || isbn)} />
    </PageShell>
  );
}
