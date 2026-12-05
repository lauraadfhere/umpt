import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getPublicBackupSettings } from "@/lib/backup-config";
import { DashboardShell } from "@/components/admin/DashboardShell";
import { BackupSettingsForm } from "@/components/admin/BackupSettingsForm";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "dashboard.backups" });
  return { title: t("title"), robots: { index: false } };
}

export default async function DashboardBackupsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin(locale);
  const t = await getTranslations("dashboard.backups");
  const settings = await getPublicBackupSettings();

  return (
    <DashboardShell active="backups" title={t("title")}>
      <p className="mb-6 max-w-3xl text-[14px] text-muted">{t("intro")}</p>
      <BackupSettingsForm initial={settings} />
    </DashboardShell>
  );
}
