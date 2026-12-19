import { parseRichText, type RichElement, type RichNode } from "@/lib/richtext";

type Context = { inPre?: boolean };

function renderNodes(nodes: RichNode[], context: Context = {}): React.ReactNode[] {
  return nodes.map((node, index) => renderNode(node, index, context));
}

function renderNode(node: RichNode, index: number, context: Context): React.ReactNode {
  if (node.type === "text") return node.value;
  const element = node as RichElement;
  const kids = () => renderNodes(element.children, context);

  switch (element.tag) {
    case "p":
      return (
        <p key={index} className="[&:not(:first-child)]:mt-3">
          {kids()}
        </p>
      );
    case "br":
      return <br key={index} />;
    case "strong":
      return <strong key={index} className="font-semibold">{kids()}</strong>;
    case "em":
      return <em key={index}>{kids()}</em>;
    case "u":
      return (
        <u key={index} className="underline-offset-2">
          {kids()}
        </u>
      );
    case "a":
      return element.href ? (
        <a key={index} href={element.href} className="text-link underline underline-offset-2 hover:text-link-hover" rel="noreferrer noopener" target="_blank">
          {kids()}
        </a>
      ) : (
        <span key={index}>{kids()}</span>
      );
    case "blockquote":
      return (
        <blockquote key={index} className="mt-3 border-s-4 border-accent bg-panel px-4 py-3 italic [&>p:first-child]:mt-0">
          {kids()}
        </blockquote>
      );
    case "pre":
      return (
        <pre
          key={index}
          dir="ltr"
          className="mt-4 overflow-x-auto rounded-lg border border-[#e5e7eb] bg-[#f6f8fa] px-4 pb-4 pt-10 text-start font-mono text-[13.5px] leading-[1.55] text-[#1f2328]"
        >
          {renderNodes(element.children, { inPre: true })}
        </pre>
      );
    case "code":
      return context.inPre ? (
        <code key={index}>{kids()}</code>
      ) : (
        <code key={index} dir="ltr" className="rounded bg-[#e8eaed] px-1.5 py-0.5 font-mono text-[0.88em] text-[#1f2328]">
          {kids()}
        </code>
      );
    case "h2":
      return (
        <h2 key={index} className="mt-4 text-[20px] font-semibold text-text">
          {kids()}
        </h2>
      );
    case "h3":
      return (
        <h3 key={index} className="mt-3 text-[17px] font-semibold text-text">
          {kids()}
        </h3>
      );
    case "hr":
      return <hr key={index} className="my-4 border-rule" />;
    case "ul":
      return (
        <ul key={index} className="mt-3 list-disc space-y-1 ps-6">
          {kids()}
        </ul>
      );
    case "ol":
      return (
        <ol key={index} className="mt-3 list-decimal space-y-1 ps-6">
          {kids()}
        </ol>
      );
    case "li":
      return (
        <li key={index} className="[&>p:first-child]:mt-0">
          {kids()}
        </li>
      );
    case "img":
      return element.src ? (
        // eslint-disable-next-line @next/next/no-img-element -- comment images from public uploads
        <img key={index} src={element.src} alt={element.alt ?? ""} loading="lazy" decoding="async" className="mt-3 max-h-[420px] w-auto max-w-full rounded-sm border border-rule" />
      ) : null;
    case "figure":
      return (
        <figure key={index} className="mt-3 [&>img]:mt-0">
          {kids()}
        </figure>
      );
    case "figcaption":
      return (
        <figcaption key={index} className="mt-1.5 text-[13px] italic text-muted">
          {kids()}
        </figcaption>
      );
    case "div":
      return (
        <div key={index} className="mt-2">
          {kids()}
        </div>
      );
    case "span":
      return <span key={index}>{kids()}</span>;
    default:
      return <span key={index}>{kids()}</span>;
  }
}

export function CommentMessageBody({ html, plainClassName }: { html: string; plainClassName?: string }) {
  const nodes = parseRichText(html);
  if (nodes.length === 0) {
    return <p className={plainClassName}>{html.replace(/<[^>]*>/g, " ").trim()}</p>;
  }
  return (
    <div className={`comment-body site-rich break-words leading-[1.7] text-text ${plainClassName ?? ""}`}>
      {renderNodes(nodes)}
    </div>
  );
}
