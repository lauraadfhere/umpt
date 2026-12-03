/* eslint-disable @next/next/no-img-element -- hero background may be Parse/R2 URLs */
import { IconSearch } from "@/components/ui/Icons";
import { useTranslations } from "next-intl";
import { DEFAULT_HERO_CONTEXT, type HeroContextSettings } from "@/lib/hero-context-config";
import { heroBackgroundFilterCss } from "@/lib/hero-image-filters";
import { HeroContextPanel } from "@/components/reading/HeroContextPanel";

type Props = {
  title: string;
  description?: string;
  search?: {
    action: string;
    placeholder: string;
    defaultValue?: string;
    authorValue?: string;
    isbnValue?: string;
  };
  context?: HeroContextSettings | null;
  variant?: "default" | "books";
};

function HeroSearch({
  search,
  className = "",
  booksStyle = false,
}: {
  search: NonNullable<Props["search"]>;
  className?: string;
  booksStyle?: boolean;
}) {
  const t = useTranslations("search");
  const tBooks = useTranslations("books");

  return (
    <form
      action={search.action}
      role="search"
      className={`flex w-full shrink-0 bg-white ${booksStyle ? "flex-col gap-3 sm:flex-row sm:items-end" : "h-[42px] max-w-[480px] items-center shadow-md"} ${className}`}
    >
      {booksStyle ? (
        <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-3">
          <label className="min-w-0 text-[12px] font-semibold text-text">
            {tBooks("titleFilter")}
            <input
              id="hero-search"
              name="q"
              type="search"
              defaultValue={search.defaultValue}
              placeholder={search.placeholder}
              className="mt-1 h-[46px] w-full border border-rule bg-white px-3 text-[15px] font-normal text-text outline-none placeholder:text-[#666] focus:border-black sm:text-base"
            />
          </label>
          <label className="min-w-0 text-[12px] font-semibold text-text">
            {tBooks("authorFilter")}
            <input
              name="author"
              type="search"
              defaultValue={search.authorValue}
              placeholder={tBooks("authorPlaceholder")}
              className="mt-1 h-[46px] w-full border border-rule bg-white px-3 text-[15px] font-normal text-text outline-none placeholder:text-[#666] focus:border-black sm:text-base"
            />
          </label>
          <label className="min-w-0 text-[12px] font-semibold text-text">
            {tBooks("isbnFilter")}
            <input
              name="isbn"
              type="search"
              defaultValue={search.isbnValue}
              placeholder={tBooks("isbnPlaceholder")}
              className="mt-1 h-[46px] w-full border border-rule bg-white px-3 text-[15px] font-normal text-text outline-none placeholder:text-[#666] focus:border-black sm:text-base"
            />
          </label>
        </div>
      ) : (
        <>
          <label className="sr-only" htmlFor="hero-search">
            {search.placeholder}
          </label>
          <input
            id="hero-search"
            name="q"
            type="search"
            defaultValue={search.defaultValue}
            placeholder={search.placeholder}
            className="h-full min-w-0 flex-1 bg-transparent px-3 text-[15px] text-text outline-none placeholder:italic placeholder:text-[#9a9a9a]"
          />
        </>
      )}
      <button
        type="submit"
        className={`flex h-[46px] shrink-0 items-center justify-center ${booksStyle ? "gap-2 bg-black px-5 font-semibold text-white hover:bg-[#292929] sm:min-w-[112px]" : "w-11 text-[#888] hover:text-text"}`}
        aria-label={search.placeholder}
      >
        {booksStyle ? <span>{t("submit")}</span> : null}
        <IconSearch className="size-5" />
      </button>
    </form>
  );
}

function HeroArt() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1200 180" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <g fill="none" strokeLinecap="round">
        <path d="M-40 230 L230 -40" stroke="#7b7b7b" strokeWidth="70" />
        <path d="M120 230 L330 20 L540 230" stroke="#7a7a7a" strokeWidth="46" />
        <path d="M430 -60 L640 150 L850 -60" stroke="#7d7d7d" strokeWidth="58" />
        <path d="M760 240 L980 20 L1200 240" stroke="#7b7b7b" strokeWidth="64" />
        <path d="M1010 -40 L1260 210" stroke="#7e7e7e" strokeWidth="40" />
        <path d="M600 260 L820 40" stroke="#686868" strokeWidth="6" />
        <path d="M250 -20 L470 200" stroke="#686868" strokeWidth="5" />
      </g>
    </svg>
  );
}

export function HeroBanner({ title, description, search, context, variant = "default" }: Props) {
  const isBooks = variant === "books";
  const hero = context ?? DEFAULT_HERO_CONTEXT;
  const displayTitle = !isBooks && hero.titleOverride?.trim() ? hero.titleOverride : title;
  const booksBackgroundImageUrl =
    hero.booksBackgroundImageUrl || (hero.backgroundMode === "image" ? hero.backgroundImageUrl : "");
  const overlayPct = hero.overlayOpacity;
  const useImage = !isBooks && hero.backgroundMode === "image" && hero.backgroundImageUrl;
  const tiled = useImage && hero.backgroundFit === "tile";
  const imageFilter = useImage ? heroBackgroundFilterCss(hero) : undefined;

  return (
    <div className={`relative overflow-hidden ${isBooks ? "text-text" : "bg-hero text-white"}`}>
      {!isBooks && useImage ? (
        <div
          className="pointer-events-none absolute inset-0 scale-[1.02]"
          style={{
            backgroundImage: `url(${hero.backgroundImageUrl})`,
            backgroundSize: tiled ? "180px 180px" : "cover",
            backgroundRepeat: tiled ? "repeat" : "no-repeat",
            backgroundPosition: "center",
            filter: imageFilter,
          }}
          aria-hidden
        />
      ) : !isBooks ? (
        <HeroArt />
      ) : null}
      {!isBooks && useImage ? (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `linear-gradient(100deg, rgba(0,0,0,${overlayPct * 0.009}) 0%, rgba(0,0,0,${overlayPct * 0.004}) 42%, rgba(0,0,0,${overlayPct * 0.0065}) 100%)`,
          }}
          aria-hidden
        />
      ) : !isBooks ? (
        <div className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: overlayPct / 100 }} aria-hidden />
      ) : null}
      {isBooks ? (
        <div
          className="relative overflow-hidden bg-[#dedbd4] text-text"
          style={
            booksBackgroundImageUrl
              ? {
                  backgroundImage: `url(${booksBackgroundImageUrl})`,
                  backgroundPosition: "center",
                  backgroundSize: "cover",
                }
              : undefined
          }
        >
          {booksBackgroundImageUrl ? <div className="absolute inset-0 bg-black/10" aria-hidden /> : null}
          <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-10">
            <div className="relative border border-black/30 bg-white p-5 sm:p-8 lg:p-10">
              <div className="flex items-start justify-between gap-8">
                <div className="min-w-0">
                  <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.02em] sm:text-[38px] md:text-[42px]">{displayTitle}</h1>
                  {description ? <p className="mt-3 max-w-[70ch] text-[15px] leading-relaxed text-muted sm:text-base">{description}</p> : null}
                </div>
                <img
                  src="/books/krabben_horizontal-books_black_with-R.png"
                  alt="Krabben Books"
                  width={220}
                  height={52}
                  className="hidden h-auto w-[180px] shrink-0 md:block lg:w-[220px]"
                />
              </div>
              {search ? <HeroSearch search={search} booksStyle className="mt-6 max-w-none sm:mt-7" /> : null}
            </div>
          </div>
        </div>
      ) : (
        <div className="relative mx-auto flex max-w-[1200px] flex-col gap-6 px-6 py-8 md:min-h-[122px] md:flex-row md:flex-wrap md:items-center md:justify-between">
          <div className="min-w-0 flex-1">
            <h1 className="text-[34px] font-semibold tracking-[0.01em] [text-shadow:0_1px_3px_rgba(0,0,0,0.55),0_0_24px_rgba(0,0,0,0.35)] md:text-[40px]">{displayTitle}</h1>
            {hero.showContextPanel && hero.contextHtml ? <HeroContextPanel html={hero.contextHtml} panelOpacity={hero.panelOpacity} /> : null}
          </div>
          {search ? <HeroSearch search={search} /> : null}
        </div>
      )}
    </div>
  );
}