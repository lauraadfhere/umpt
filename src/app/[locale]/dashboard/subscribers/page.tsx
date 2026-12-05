import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getSubscribers } from "@/lib/subscribers";
import { getBooks } from "@/lib/catalog";
import { CopySubscriberEmails } from "@/components/admin/CopySubscriberEmails";
import { SubscriberCampaign } from "@/components/admin/SubscriberCampaign";
import { DashboardShell } from "@/components/admin/DashboardShell";
import { Panel } from "@/components/ui/SectionTitle";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "dashboard.subscribers" });
  return { title: t("title"), robots: { index: false } };
}

export default async function DashboardSubscribersPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin(locale);
  const t = await getTranslations("dashboard.subscribers");

  let subscribers: Awaited<ReturnType<typeof getSubscribers>> = [];
  let books: Awaited<ReturnType<typeof getBooks>>["books"] = [];
  let error = "";
  try {
    [subscribers, { books }] = await Promise.all([getSubscribers(), getBooks()]);
  } catch (caught) {
    error = caught instanceof Error ? caught.message : t("loadError");
  }

  const active = subscribers.filter((row) => row.status.toLowerCase() === "active");
  const emails = active.map((row) => row.email).filter(Boolean);

  return (
    <DashboardShell active="subscribers" title={t("title")}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-[14px] text-muted">{t("hint", { count: active.length })}</p>
        <CopySubscriberEmails emails={emails} />
      </div>

      {error && (
        <p role="alert" className="mb-6 border-s-4 border-new bg-panel px-4 py-3 text-[14px] text-new">
          {error}
        </p>
      )}

      <Panel title={t("listTitle")}>
        <SubscriberCampaign
          subscribers={subscribers.filter((subscriber) => subscriber.status.toLowerCase() !== "removed")}
          books={books.map(({ slug, title }) => ({ slug, title }))}
          locale={locale}
        />
      </Panel>
    </DashboardShell>
  );
}