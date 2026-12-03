import { useTranslations } from "next-intl";
import type { Book } from "@/lib/catalog";
import { BookCard } from "@/components/books/BookCard";
import { SectionTitle } from "@/components/ui/SectionTitle";

export function BooksSection({ books, title, hasFilters = false }: { books: Book[]; title?: string; hasFilters?: boolean }) {
  const t = useTranslations("books");
  const notebooks = books.filter((book) => /\bnotebooks?\b/i.test(`${book.category} ${book.format}`));
  const paperBooks = books.filter((book) => /\b(?:paper\s?back|paper\s?books?)\b/i.test(`${book.category} ${book.format}`));
  const otherBooks = books.filter((book) => !notebooks.includes(book) && !paperBooks.includes(book));

  return (
    <section>
      <div className="mx-auto max-w-[1440px] px-4 pt-5 pb-10 sm:px-6 md:pt-6 md:pb-12">
        <SectionTitle className="mb-5">{title ?? t("sectionTitle")}</SectionTitle>
        {books.length === 0 ? (
          <p className="border-y border-rule py-6 text-[14px] text-muted">{hasFilters ? t("noMatches") : t("noBooks")}</p>
        ) : (
          <div className="space-y-10">
            <BookGroup title={t("notebooks")} books={notebooks} emptyLabel={t("noCategoryBooks")} />
            <BookGroup title={t("paperBooks")} books={paperBooks} />
            <BookGroup title={t("otherBooks")} books={otherBooks} />
          </div>
        )}
      </div>
    </section>
  );
}

function BookGroup({ title, books, emptyLabel }: { title: string; books: Book[]; emptyLabel?: string }) {
  return (
    <section>
      <SectionTitle as="h3" size="md" className="mb-4">{title}</SectionTitle>
      {books.length > 0 ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-5 lg:gap-6 xl:grid-cols-6">
          {books.map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      ) : emptyLabel ? (
        <p className="border-y border-rule py-4 text-[14px] text-muted">{emptyLabel}</p>
      ) : null}
    </section>
  );
}
