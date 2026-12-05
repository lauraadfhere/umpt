import { getLogoSettings } from "@/lib/logo";
import { PRODUCTION_SITE_URL } from "@/lib/seo";

export function escapeEmailHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character] ?? character;
  });
}

export function getPublicSiteUrl() {
  const configured = process.env.NODE_ENV === "production"
    ? PRODUCTION_SITE_URL
    : process.env.NEXT_PUBLIC_SITE_URL?.trim() || PRODUCTION_SITE_URL;
  try {
    const url = new URL(configured);
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Unsupported site URL protocol.");
    return url.origin;
  } catch {
    throw new Error("NEXT_PUBLIC_SITE_URL must be an absolute HTTP(S) URL.");
  }
}

export async function brandedEmail(locale: string, title: string, content: string) {
  const safeLocale = escapeEmailHtml(locale);
  const direction = locale.toLowerCase().split("-")[0] === "ar" ? "rtl" : "ltr";
  const siteUrl = getPublicSiteUrl();
  const safeSiteUrl = escapeEmailHtml(siteUrl);
  const logo = await getLogoSettings();
  const logoUrl = logo.mode === "image" ? logo.headerUrl : "";
  let logoSrc = "";
  if (logoUrl) {
    const absoluteLogoUrl = new URL(logoUrl, siteUrl);
    absoluteLogoUrl.protocol = "https:";
    logoSrc = escapeEmailHtml(absoluteLogoUrl.toString());
  }
  const brand = logoSrc
    ? `<img src="${logoSrc}" alt="Buriet" width="150" style="display:block;width:150px;max-width:100%;height:auto;max-height:48px;object-fit:contain">`
    : `<span style="color:#fff;font-size:23px;font-weight:700;letter-spacing:.02em">Buriet</span>`;

  return `<!doctype html>
<html lang="${safeLocale}" dir="${direction}">
  <body style="margin:0;background:#f3f3f3;color:#171717;font-family:Arial,Helvetica,sans-serif">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeEmailHtml(title)}</div>
    <main style="max-width:600px;margin:32px auto;padding:0 16px">
      <header style="padding:18px 24px;background:#050505;color:#fff">
        <a href="${safeSiteUrl}" style="display:inline-block;color:#fff;text-decoration:none">${brand}</a>
        <p style="margin:10px 0 0;font-size:12px;line-height:1.5">
          <a href="${safeSiteUrl}" style="color:#fff;text-decoration:underline">${escapeEmailHtml(siteUrl)}</a>
        </p>
      </header>
      <section style="padding:28px 24px;background:#fff;border:1px solid #dedede;border-top:0">
        <h1 style="margin:0 0 18px;font-size:23px;line-height:1.3;color:#050505">${escapeEmailHtml(title)}</h1>
        ${content}
      </section>
      <footer style="padding:18px 24px;color:#333;font-size:12px;line-height:1.6">
        <a href="${safeSiteUrl}" style="color:#111;text-decoration:underline">${escapeEmailHtml(siteUrl)}</a>
      </footer>
    </main>
  </body>
</html>`;
}
