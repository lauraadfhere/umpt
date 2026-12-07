/* eslint-disable @next/next/no-img-element -- interior previews point at Parse/R2 hosts */
import { getTranslations } from "next-intl/server";

export async function BookInteriorGallery({ images, bookTitle }: { images: string[]; bookTitle: string }) {
  if (!images.length) return null;
  const t = await getTranslations("books.detail");

  return (
    <section aria-labelledby="book-interior-heading" className="mt-10 border-t border-rule pt-8 sm:mt-12 sm:pt-10">
      <h2 id="book-interior-heading" className="mb-5 text-[22px] font-semibold text-text sm:text-[25px]">
        {t("interiorTitle")}
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {images.map((url, index) => (
          <li key={`${url}-${index}`}>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="block overflow-hidden border border-rule bg-panel transition hover:border-link"
            >
              <img
                src={url}
                alt={t("interiorAlt", { title: bookTitle, n: index + 1 })}
                loading="lazy"
                className="aspect-[3/4] w-full object-cover transition duration-200 hover:scale-[1.03]"
              />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
