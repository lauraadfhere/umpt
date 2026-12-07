import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { HOME_CATEGORIES } from "@/lib/home-categories";
import { CategoryArt } from "@/components/home/CategoryArt";

export async function CategoryGrid() {
  const t = await getTranslations("home.categories");

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 lg:gap-0">
      {HOME_CATEGORIES.map((category) => (
        <li key={category.key}>
          <Link
            href={{ pathname: "/posts", query: { category: category.key } }}
            className="group relative flex aspect-[3/4] w-full flex-col overflow-hidden border border-rule bg-white text-text transition hover:border-text"
          >
            <span className="relative z-[1] px-3 pt-4 pb-2">
              <span className="block text-[17px] leading-tight font-bold italic tracking-tight sm:text-[18px]">{t(`${category.key}.name`)}</span>
              <span className="mt-1 block text-[11px] leading-snug text-muted sm:text-[12px]">{t(`${category.key}.subtitle`)}</span>
            </span>
            <span className="relative z-[1] mt-auto flex flex-1 items-stretch px-3 pb-4">
              <CategoryArt categoryKey={category.key} color="#ffffff" className="h-full w-full text-text transition duration-300 group-hover:scale-[1.06]" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}