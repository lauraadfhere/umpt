import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getSocialLinks } from "@/lib/social-links";
import { DashboardShell } from "@/components/admin/DashboardShell";
import { SocialLinksForm } from "@/components/admin/SocialLinksForm";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "dashboard.social" });
  return { title: t("title"), robots: { index: false } };
}

export default async function DashboardSocialPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin(locale);
  const t = await getTranslations("dashboard.social");
  const settings = await getSocialLinks();

  return (
    <DashboardShell active="social" title={t("title")}>
      <p className="mb-6 max-w-2xl text-[14px] text-muted">{t("hint")}</p>
      <SocialLinksForm initial={settings} />
    </DashboardShell>
  );
}
