import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageShell } from "@/components/layout/PageShell";
import { ReaderEmailVerification } from "@/components/reader/ReaderEmailVerification";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "readerVerification" });
  return { title: t("title"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function ReaderEmailVerificationPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const query = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("breadcrumb");
  const token = typeof query.token === "string" ? query.token : "";

  return (
    <PageShell breadcrumbs={[{ label: t("home"), href: "/" }, { label: t("reader") }]}>
      <ReaderEmailVerification token={token} />
    </PageShell>
  );
}
