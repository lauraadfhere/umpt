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
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://buriet.co.uk";
  try {
    const url = new URL(configured);
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Unsupported site URL protocol.");
    return url.origin;
  } catch {
    throw new Error("NEXT_PUBLIC_SITE_URL must be an absolute HTTP(S) URL.");
  }
}

export function brandedEmail(locale: string, title: string, content: string) {
  const safeLocale = escapeEmailHtml(locale);
  const direction = locale.toLowerCase().split("-")[0] === "ar" ? "rtl" : "ltr";
  const siteUrl = getPublicSiteUrl();
  const safeSiteUrl = escapeEmailHtml(siteUrl);

  return `<!doctype html>
<html lang="${safeLocale}" dir="${direction}">
  <body style="margin:0;background:#f2f4f6;color:#202b33;font-family:Arial,Helvetica,sans-serif">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeEmailHtml(title)}</div>
    <main style="max-width:600px;margin:32px auto;padding:0 16px">
      <header style="padding:18px 24px;background:#18384b;color:#fff">
        <a href="${safeSiteUrl}" style="color:#fff;text-decoration:none;font-size:22px;font-weight:700;letter-spacing:.02em">Buriet</a>
      </header>
      <section style="padding:28px 24px;background:#fff;border:1px solid #dce2e6;border-top:0">
        <h1 style="margin:0 0 18px;font-size:23px;line-height:1.3;color:#18384b">${escapeEmailHtml(title)}</h1>
        ${content}
      </section>
      <footer style="padding:18px 24px;color:#52616b;font-size:12px;line-height:1.6">
        <a href="${safeSiteUrl}" style="color:#1a5276;text-decoration:underline">${escapeEmailHtml(siteUrl)}</a>
      </footer>
    </main>
  </body>
</html>`;
}
