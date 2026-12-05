import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { UnsubscribeForm } from "@/components/subscribers/UnsubscribeForm";
import { PageShell } from "@/components/layout/PageShell";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "newsletterUnsubscribe" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function NewsletterUnsubscribePage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { token } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("newsletterUnsubscribe");

  return (
    <PageShell active="books" hero={{ title: t("title") }} breadcrumbs={[]} applyHeroContext={false}>
      <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 sm:py-14">
        <UnsubscribeForm token={typeof token === "string" ? token : ""} />
      </div>
    </PageShell>
  );
}
