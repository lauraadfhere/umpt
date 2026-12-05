import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthorAvatar } from "@/components/ui/AuthorAvatar";
import { PageShell } from "@/components/layout/PageShell";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { authorProfileSlug } from "@/lib/author-profiles";
import { formatDate } from "@/lib/format";
import { getPosts, type PostSummary } from "@/lib/posts";
import { getProfileSettings } from "@/lib/profile";
import { namesMatch } from "@/lib/profile-config";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; slug: string }> };

async function loadAuthor(slug: string, locale: string) {
  const [posts, profile] = await Promise.all([getPosts(locale), getProfileSettings()]);
  const bylines = (post: PostSummary) => (post.authors.length ? post.authors : profile.displayName ? [profile.displayName] : []);
  const name = posts.flatMap(bylines).find((author) => authorProfileSlug(author) === slug);
  if (!name) return null;
  const works = posts.filter((post) => bylines(post).some((author) => authorProfileSlug(author) === slug));
  return {
    name,
    works,
    profile: namesMatch(name, profile.displayName) ? profile : null,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "authorProfile" });
  const author = await loadAuthor(slug, locale);
  if (!author) notFound();
  return pageMetadata({
    locale,
    path: `/author/${slug}`,
    title: t("title", { name: author.name }),
    description: author.profile?.bio || t("metaDescription", { name: author.name }),
  });
}

export default async function AuthorProfilePage({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const [author, t, tBreadcrumb, tPosts] = await Promise.all([
    loadAuthor(slug, locale),
    getTranslations("authorProfile"),
    getTranslations("breadcrumb"),
    getTranslations("posts"),
  ]);
  if (!author) notFound();

  return (
    <PageShell
      active="journals"
      breadcrumbs={[
        { label: tBreadcrumb("home"), href: "/" },
        { label: tPosts("heroTitle"), href: "/posts" },
        { label: author.name },
      ]}
    >
      <div className="mx-auto max-w-[1000px] px-4 py-8 sm:px-6">
        <header className="flex items-start gap-4 border-b border-rule pb-6">
          <AuthorAvatar name={author.name} src={author.profile?.avatarUrl || undefined} className="size-16 shrink-0" />
          <div className="min-w-0">
            <h1 className="text-[25px] leading-tight font-semibold text-text sm:text-[32px]">{author.name}</h1>
            {author.profile?.linkedinUrl || author.profile?.youtubeUrl ? (
              <div className="mt-2 flex items-center gap-2">
                {author.profile.linkedinUrl ? (
                  <a
                    href={author.profile.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t("linkedin")}
                    title={t("linkedin")}
                    className="inline-flex size-8 items-center justify-center border border-rule text-link transition-colors hover:border-link hover:bg-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden className="size-4 fill-current">
                      <path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2ZM8.34 18H5.67V9.4h2.67ZM7 8.22a1.55 1.55 0 1 1 .02-3.1A1.55 1.55 0 0 1 7 8.22ZM18.34 18h-2.67v-4.18c0-1-.02-2.28-1.39-2.28-1.39 0-1.6 1.08-1.6 2.2V18h-2.67V9.4h2.56v1.17h.04a2.8 2.8 0 0 1 2.52-1.39c2.7 0 3.2 1.78 3.2 4.1Z" />
                    </svg>
                  </a>
                ) : null}
                {author.profile.youtubeUrl ? (
                  <a
                    href={author.profile.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t("youtube")}
                    title={t("youtube")}
                    className="inline-flex size-8 items-center justify-center border border-rule text-link transition-colors hover:border-link hover:bg-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden className="size-[18px] fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="5" width="18" height="14" rx="4" />
                      <path d="m10 9 5 3-5 3z" />
                    </svg>
                  </a>
                ) : null}
              </div>
            ) : null}
            {author.profile?.affiliation ? <p className="mt-2 text-[14px] text-muted">{author.profile.affiliation}</p> : null}
            {author.profile?.bio ? <p className="mt-4 max-w-[72ch] text-[15px] leading-relaxed text-text">{author.profile.bio}</p> : null}
          </div>
        </header>
        <section className="mt-8">
          <h2 className="text-[18px] font-semibold text-text">{t("worksTitle")}</h2>
          <ul className="mt-3 divide-y divide-rule border-y border-rule">
            {author.works.map((post) => (
              <li key={post.id} className="py-4">
                <Link href={`/posts/${post.slug}`} className="text-[16px] font-semibold text-link hover:underline">
                  {post.title}
                </Link>
                {post.publishedAt ? <p className="mt-1 text-[13px] text-muted">{formatDate(post.publishedAt, locale)}</p> : null}
                {post.excerpt ? <p className="mt-2 max-w-[72ch] text-[14px] leading-relaxed text-text">{post.excerpt}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </PageShell>
  );
}
