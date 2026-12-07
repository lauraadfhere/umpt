import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getSiteScriptsUncached } from "@/lib/site-scripts";
import { ScriptsForm } from "@/components/admin/ScriptsForm";
import { DashboardShell } from "@/components/admin/DashboardShell";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "dashboard.scripts" });
  return { title: t("title"), robots: { index: false } };
}

export default async function DashboardScriptsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin(locale);
  const t = await getTranslations("dashboard.scripts");

  const scripts = await getSiteScriptsUncached().catch(() => ({ headCode: "", bodyCode: "" }));

  return (
    <DashboardShell active="scripts" title={t("title")}>
      <p className="mb-6 max-w-2xl text-[14px] text-muted">{t("intro")}</p>
      <ScriptsForm initial={scripts} />
    </DashboardShell>
  );
}
