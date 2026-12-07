import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getReaderSession } from "@/lib/reader-auth";
import { AccountHeaderSearch } from "@/components/reader/AccountHeaderSearch";
import { ReaderAccountPanel } from "@/components/reader/ReaderAccountPanel";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "account" });
  return { title: t("title"), robots: { index: false } };
}

export default async function AccountPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("account");
  const session = await getReaderSession();

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="bg-black text-white">
        <div className="mx-auto flex h-12 max-w-[1200px] items-center justify-between px-4 sm:px-6">
          <Link href="/" className="text-[13px] font-semibold text-white/85 hover:text-white hover:underline">
            {t("home")}
          </Link>
          <div className="flex items-center gap-4">
            <AccountHeaderSearch locale={locale} placeholder={t("searchPlaceholder")} submitLabel={t("searchSubmit")} />
            <Link href="/account" className="text-[13px] font-semibold text-white hover:underline">
              {session ? t("account") : t("signIn")}
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[520px] flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-[24px] font-semibold text-text">{t("title")}</h1>
        <p className="mt-2 text-[14px] leading-6 text-muted">{t("subtitle")}</p>
        <div className="mt-8">
          <ReaderAccountPanel />
        </div>
      </main>
    </div>
  );
}
