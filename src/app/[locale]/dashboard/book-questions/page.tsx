import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { getBookQuestionsForModeration } from "@/lib/book-questions";
import { formatDate } from "@/lib/format";
import { BookQuestionActions } from "@/components/admin/BookQuestionActions";
import { DashboardShell } from "@/components/admin/DashboardShell";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ status?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "dashboard.bookQuestions" });
  return { title: t("title"), robots: { index: false } };
}

export default async function DashboardBookQuestionsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { status } = await searchParams;
  setRequestLocale(locale);
  await requireAdmin(locale);
  const t = await getTranslations("dashboard.bookQuestions");
  const filter = status === "published" || status === "all" ? status : "pending";

  let questions: Awaited<ReturnType<typeof getBookQuestionsForModeration>> = [];
  let error = "";
  try {
    questions = await getBookQuestionsForModeration();
  } catch (caught) {
    error = caught instanceof Error ? caught.message : t("loadError");
  }

  const pending = questions.filter((item) => !item.isApproved).length;
  const visible = questions.filter((item) => (filter === "pending" ? !item.isApproved : filter === "published" ? item.isApproved : true));
  const filters = [
    { key: "pending", label: t("pending") },
    { key: "published", label: t("published") },
    { key: "all", label: t("all") },
  ] as const;

  return (
    <DashboardShell active="reviews" title={t("title")}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-[14px] text-muted">{pending === 0 ? t("nonePending") : t("pendingCount", { count: pending })}</p>
        <Link href="/dashboard/reviews" className="text-[13px] font-semibold text-link hover:underline">{t("reviewsLink")}</Link>
      </div>

      {error ? <p role="alert" className="mb-6 border-s-4 border-new bg-panel px-4 py-3 text-[14px] text-new">{error}</p> : null}

      <div className="mb-6 flex flex-wrap gap-2 border border-rule bg-white px-3 py-2 text-[13px]">
        {filters.map((item) => (
          <Link
            key={item.key}
            href={{ pathname: "/dashboard/book-questions", query: { status: item.key } }}
            className={`px-3 py-1.5 ${filter === item.key ? "bg-panel font-semibold text-link" : "text-text hover:bg-panel"}`}
          >
            {item.label}{item.key === "pending" && pending > 0 ? ` (${pending})` : ""}
          </Link>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="border border-rule bg-white px-5 py-8 text-[14px] text-muted">{t("empty")}</p>
      ) : (
        <div className="space-y-4">
          {visible.map((item) => (
            <article key={item.id} className="border border-rule bg-white">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule px-5 py-3">
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-text">{item.name}</p>
                  <p className="mt-0.5 text-[12px] text-muted">
                    {item.email}{item.createdAt ? ` · ${formatDate(item.createdAt, locale)}` : ""}
                    {item.bookSlug ? <>{" · "}<Link href={`/books/${item.bookSlug}`} target="_blank" className="text-link hover:underline">{item.bookSlug}</Link></> : null}
                  </p>
                </div>
                <span className={`px-2.5 py-1 text-[11px] font-semibold ${item.isApproved ? "bg-panel text-edition" : "bg-[#fdf2f2] text-new"}`}>
                  {item.isApproved ? t("published") : t("pending")}
                </span>
              </div>
              <div className="px-5 py-4">
                <p className="mb-1 text-[11px] font-semibold tracking-wide text-muted uppercase">{t("questionLabel")}</p>
                <p className="whitespace-pre-wrap text-[14px] leading-6 text-text">{item.question}</p>
              </div>
              <BookQuestionActions id={item.id} answer={item.answer} isApproved={item.isApproved} />
            </article>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
