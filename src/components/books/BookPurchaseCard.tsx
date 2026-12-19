"use client";

import { useTranslations } from "next-intl";
import { IconArrowRight } from "@/components/ui/Icons";
import { storefrontLabel, type StorefrontLink } from "@/lib/storefront-links";

export function BookPurchaseCard({
  links,
  buyUrl,
  koboUrl,
  price,
  format,
}: {
  links?: StorefrontLink[];
  buyUrl: string;
  koboUrl: string;
  price: string;
  format: string;
}) {
  const t = useTranslations("books.detail");
  const storefronts =
    links && links.length > 0
      ? links
      : [
          ...(buyUrl ? [{ platform: "amazon" as const, url: buyUrl }] : []),
          ...(koboUrl ? [{ platform: "kobo" as const, url: koboUrl }] : []),
        ];
  const primary = storefronts[0];
  const secondary = storefronts.slice(1);

  return (
    <aside className="lg:sticky lg:top-6">
      <div className="border border-rule bg-panel p-4">
        {price && (
          <p className="text-[22px] font-semibold text-text">
            {price}
            <span className="ms-2 text-[13px] font-normal text-muted">{t("priceNote")}</span>
          </p>
        )}
        {format && <p className="mt-1 text-[13px] text-muted">{format}</p>}
        {primary ? (
          <a
            href={primary.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex w-full items-center justify-center gap-2 bg-[#e8912d] px-4 py-2.5 text-[15px] font-semibold text-[#111] hover:brightness-95"
          >
            {primary.platform === "amazon" ? t("buyNow") : t("buyOnStore", { store: storefrontLabel(primary.platform) })}
            <IconArrowRight className="h-3 w-7 rtl:rotate-180" />
          </a>
        ) : (
          <p className="mt-4 text-[13px] text-muted">{t("noBuyLink")}</p>
        )}
        {secondary.map((link) => (
          <a
            key={link.platform}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("buyOnStore", { store: storefrontLabel(link.platform) })}
            className="mt-2 flex w-full items-center justify-center gap-2 border border-rule bg-panel px-4 py-2.5 text-[14px] font-semibold text-text hover:border-link hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link"
          >
            {t("buyOnStore", { store: storefrontLabel(link.platform) })}
            <IconArrowRight className="h-3 w-7 rtl:rotate-180" />
          </a>
        ))}
        <p className="mt-3 text-[12px] leading-snug text-muted">{t("purchaseDisclaimer")}</p>
      </div>
    </aside>
  );
}
