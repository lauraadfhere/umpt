"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Book } from "@/lib/catalog";
import { BookCover } from "@/components/books/BookCover";

export function BookCard({ book }: { book: Book }) {
  const t = useTranslations("books");

  return (
    <article id={book.slug} className="group min-w-0 scroll-mt-24">
      <Link href={`/books/${book.slug}`} className="mx-auto block w-full max-w-[176px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black">
        <BookCover
          title={book.title}
          cover={book.cover}
          isNew={book.isNew}
          newLabel={t("new")}
          className="aspect-[2/3] w-full overflow-hidden border border-black bg-white shadow-[0_6px_14px_rgba(0,0,0,0.28)] transition-[transform,box-shadow] duration-200 ease-out group-hover:-translate-y-1 group-hover:shadow-[0_10px_20px_rgba(0,0,0,0.38)] motion-reduce:transition-none"
          fit="contain"
          borderless
        />
      </Link>
      <div className="mx-auto mt-3 max-w-[176px]">
        <h3 className="line-clamp-2 min-h-10 text-[14px] leading-5 font-semibold text-text sm:text-[15px]">
          <Link href={`/books/${book.slug}`} className="hover:text-link hover:underline">
            {book.title}
          </Link>
        </h3>
        {book.year && <p className="mt-1 text-[12px] text-muted">{book.year}</p>}
        {book.storefrontLinks?.[0]?.url || book.buyUrl ? (
          <a
            href={book.storefrontLinks?.[0]?.url || book.buyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block text-[12px] font-medium text-link underline underline-offset-2 hover:text-link-hover"
          >
            {t("buyNow")}
          </a>
        ) : null}
      </div>
    </article>
  );
}