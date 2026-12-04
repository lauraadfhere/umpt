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
