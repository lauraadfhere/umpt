"use client";

import { useTranslations } from "next-intl";
import { IconArrowRight } from "@/components/ui/Icons";

export function BookPurchaseCard({ buyUrl, koboUrl, price, format }: { buyUrl: string; koboUrl: string; price: string; format: string }) {
  const t = useTranslations("books.detail");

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
        {buyUrl ? (
          <a
            href={buyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex w-full items-center justify-center gap-2 bg-[#e8912d] px-4 py-2.5 text-[15px] font-semibold text-[#111] hover:brightness-95"
          >
            {t("buyNow")}
            <IconArrowRight className="h-3 w-7 rtl:rotate-180" />
          </a>
        ) : !koboUrl ? (
          <p className="mt-4 text-[13px] text-muted">{t("noBuyLink")}</p>
        ) : null}
        {koboUrl ? (
          <a
            href={koboUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("buyOnKobo")}
            className={`${buyUrl ? "mt-2" : "mt-4"} flex w-full items-center justify-center gap-2 border border-rule bg-panel px-4 py-2.5 text-[14px] font-semibold text-text hover:border-link hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link`}
          >
            {t("buyOnKobo")}
            <IconArrowRight className="h-3 w-7 rtl:rotate-180" />
          </a>
        ) : null}
        <p className="mt-3 text-[12px] leading-snug text-muted">{t("purchaseDisclaimer")}</p>
      </div>
    </aside>
  );
}