import type { Metadata, Viewport } from "next";
import { Fira_Sans, Noto_Sans_Arabic } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { getFaviconSettings } from "@/lib/favicon";
import { faviconMetadataIcons } from "@/lib/favicon-config";
import { getSiteScripts } from "@/lib/site-scripts";
import { seoBrand, SITE_NAME, SITE_URL } from "@/lib/seo";
import "../globals.css";

const fira = Fira_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-fira",
  display: "swap",
});

const arabic = Noto_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-arabic",
  display: "swap",
});

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  // Unknown locales end in the 404 page; they only need the plain defaults.
  if (!hasLocale(routing.locales, locale)) return { metadataBase: new URL(SITE_URL) };
  const [t, favicon] = await Promise.all([
    getTranslations({ locale, namespace: "meta" }),
    getFaviconSettings().catch(() => ({ faviconUrl: "", appleTouchIconUrl: "" })),
  ]);
  // Bust browser/CDN cache when the CMS favicon URL changes.
  const iconCacheKey = favicon.faviconUrl || favicon.appleTouchIconUrl || "default";
  // Pages add their own canonical link, hreflang alternates and share tags through pageMetadata().
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: seoBrand(t("title")), template: `%s · ${seoBrand(t("title"))}` },
    description: seoBrand(t("description")),
    applicationName: SITE_NAME,
    icons: faviconMetadataIcons(iconCacheKey.slice(-48)),
    openGraph: { type: "website", siteName: SITE_NAME, title: seoBrand(t("title")), description: seoBrand(t("description")) },
    twitter: { card: "summary", title: seoBrand(t("title")), description: seoBrand(t("description")) },
    formatDetection: { telephone: false, email: false, address: false },
  };
}

export const viewport: Viewport = { themeColor: "#000000" };

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);
  const [messages, scripts] = await Promise.all([
    getMessages(),
    getSiteScripts().catch(() => ({ headCode: "", bodyCode: "" })),
  ]);

  return (
    <html
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      className={`${fira.variable} ${arabic.variable}`}
      suppressHydrationWarning
    >
      <body className="flex min-h-screen flex-col antialiased" suppressHydrationWarning>
        {/* SSR'd snippets execute like normal markup; head code goes first in body (React can't set innerHTML on <head>). */}
        {scripts.headCode ? <div dangerouslySetInnerHTML={{ __html: scripts.headCode }} /> : null}
        <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>
        {scripts.bodyCode ? <div dangerouslySetInnerHTML={{ __html: scripts.bodyCode }} /> : null}
      </body>
    </html>
  );
}
