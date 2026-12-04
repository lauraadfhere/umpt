import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthorAvatar } from "@/components/ui/AuthorAvatar";
import { PageShell } from "@/components/layout/PageShell";
import { routing } from "@/i18n/routing";
import { getPublicReaderProfile } from "@/lib/reader-profile";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const [profile, t] = await Promise.all([
    getPublicReaderProfile(slug),
    getTranslations({ locale, namespace: "reader.profile" }),
  ]);
  if (!profile) notFound();
  return pageMetadata({
    locale,
    path: `/user/${slug}`,
    title: t("title", { name: profile.displayName }),
    description: profile.bio || t("metaDescription", { name: profile.displayName }),
  });
}

export default async function PublicReaderProfilePage({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const [profile, t, tBreadcrumb] = await Promise.all([
    getPublicReaderProfile(slug),
    getTranslations("reader.profile"),
    getTranslations("breadcrumb"),
  ]);
  if (!profile) notFound();

  return (
    <PageShell breadcrumbs={[{ label: tBreadcrumb("home"), href: "/" }, { label: profile.displayName }]}>
      <article className="mx-auto max-w-[860px] px-4 py-8 sm:px-6">
        <header className="flex items-center gap-4 border-b border-rule pb-6">
          <AuthorAvatar name={profile.displayName} className="size-16 shrink-0" />
          <h1 className="text-[25px] leading-tight font-semibold text-text sm:text-[32px]">{profile.displayName}</h1>
        </header>
        <section className="mt-8 max-w-[72ch]">
          <h2 className="text-[18px] font-semibold text-text">{t("bioTitle")}</h2>
          {profile.bio ? (
            <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-text">{profile.bio}</p>
          ) : (
            <p className="mt-3 text-[14px] text-muted">{t("noBio")}</p>
          )}
        </section>
      </article>
    </PageShell>
  );
}
