/** Renders sanitized CMS / fallback HTML for About, Contact, Privacy, Terms, and Q&A. */
export function SiteRichContent({ html, fontSize = 16 }: { html: string; title?: string; fontSize?: number }) {
  if (!html.trim()) return null;
  const size = Math.min(22, Math.max(14, Math.round(fontSize)));
  return (
    <div
      className="site-rich max-w-[780px] leading-[1.7] break-words text-text [&_a]:text-link [&_a]:underline hover:[&_a]:text-link-hover [&_h2]:mt-8 [&_h2]:text-[22px] [&_h2]:font-semibold [&_h3]:mt-6 [&_h3]:text-[18px] [&_h3]:font-semibold [&_li]:my-1 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:ps-6 [&_p]:mt-4 [&_p:first-child]:mt-0 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:ps-6"
      style={{ fontSize: `${size}px` }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
