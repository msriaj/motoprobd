import Link from "next/link";
import { Fragment } from "react";

/**
 * Tiny, safe formatter for CMS pages (no HTML is ever injected):
 * blank line = paragraph, "## " / "### " headings, "- " bullet lists, **bold**, [text](/link or https://…).
 */
function inline(text: string, key: string) {
  const out: React.ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<strong key={`${key}b${i++}`}>{m[1]}</strong>);
    else {
      const href = m[3];
      if (href.startsWith("/")) out.push(<Link key={`${key}l${i++}`} href={href} className="text-[#0078cf] underline">{m[2]}</Link>);
      else if (/^https?:\/\//.test(href)) out.push(<a key={`${key}l${i++}`} href={href} target="_blank" rel="noopener nofollow" className="text-[#0078cf] underline">{m[2]}</a>);
      else out.push(m[2]);
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out.map((n, k) => <Fragment key={`${key}-${k}`}>{n}</Fragment>);
}

export function RichText({ source }: { source: string }) {
  // A heading is always its own block, and a run of "- " lines is its own list, even without blank lines around them.
  const blocks: string[] = [];
  let cur: string[] = [], kind = "";
  const flush = () => { if (cur.length) blocks.push(cur.join("\n")); cur = []; kind = ""; };
  for (const raw of source.replace(/\r\n/g, "\n").split("\n")) {
    const l = raw.trim();
    if (!l) { flush(); continue; }
    if (/^#{2,3} /.test(l)) { flush(); blocks.push(l); continue; }
    const k = /^[-*] /.test(l) ? "list" : "text";
    if (k !== kind) flush();
    kind = k; cur.push(l);
  }
  flush();
  return (
    <div className="space-y-4 leading-relaxed text-zinc-700">
      {blocks.map((b, i) => {
        const k = `b${i}`;
        if (b.startsWith("### ")) return <h3 key={k} className="pt-2 text-lg font-semibold text-zinc-900">{inline(b.slice(4), k)}</h3>;
        if (b.startsWith("## ")) return <h2 key={k} className="pt-3 text-xl font-semibold text-zinc-900">{inline(b.slice(3), k)}</h2>;
        const lines = b.split("\n");
        if (lines.every((l) => /^[-*] /.test(l))) return <ul key={k} className="list-disc space-y-1 pl-6">{lines.map((l, j) => <li key={j}>{inline(l.slice(2), `${k}${j}`)}</li>)}</ul>;
        return <p key={k}>{lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l, `${k}${j}`)}</Fragment>)}</p>;
      })}
    </div>
  );
}
