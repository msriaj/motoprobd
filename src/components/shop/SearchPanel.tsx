"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { ArrowRight, Clock, Loader2, Search, X } from "lucide-react";
import { tk } from "@/lib/site";
import { Icon } from "./icons";
import { catHref } from "@/lib/links";

type Hit = { slug: string; name: string; brand: string; bikes: string; price: number; compare: number | null; image: string | null; inStock: boolean };
const POPULAR = ["Pulsar", "R15 V3", "Gixxer", "Apache", "FZS", "Brake pad", "Helmet", "Engine oil", "Chain sprocket"];
const RECENT_KEY = "mp_recent_search";

function readRecent(): string[] {
  try { const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 6) : []; } catch { return []; }
}

/** Bold the parts of `text` that match a typed word. */
function Highlight({ text, q }: { text: string; q: string }) {
  const words = q.trim().split(/\s+/).filter((w) => w.length > 1).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!words.length) return <>{text}</>;
  const parts = text.split(new RegExp(`(${words.join("|")})`, "ig"));
  return <>{parts.map((p, i) => (i % 2 ? <mark key={i} className="bg-transparent font-semibold text-zinc-900">{p}</mark> : <Fragment key={i}>{p}</Fragment>))}</>;
}

/** The search panel that drops down under the header: live product suggestions, recent and popular searches, categories. */
export function SearchPanel({ categories, onClose }: { categories: { name: string; slug: string }[]; onClose: () => void }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<{ total: number; items: Hit[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState<string[]>([]);
  const term = q.trim();

  useEffect(() => { setRecent(readRecent()); input.current?.focus(); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Live suggestions, 200 ms after typing stops; older requests are cancelled.
  useEffect(() => {
    setActive(-1);
    if (term.length < 2) { setHits(null); setLoading(false); return; }
    const ctl = new AbortController();
    setLoading(true);
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctl.signal })
        .then((r) => r.json()).then((d) => { setHits(d); setLoading(false); })
        .catch(() => { if (!ctl.signal.aborted) setLoading(false); });
    }, 200);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [term]);

  const remember = (s: string) => {
    const next = [s, ...readRecent().filter((r) => r.toLowerCase() !== s.toLowerCase())].slice(0, 6);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };
  const go = (s: string) => { const v = s.trim(); if (!v) return; remember(v); router.push(`/shop?q=${encodeURIComponent(v)}`); onClose(); };
  const items = hits?.items ?? [];
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!items.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % items.length); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a <= 0 ? items.length - 1 : a - 1)); }
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (active >= 0 && items[active]) { remember(term); router.push(`/product/${items[active].slug}`); onClose(); }
    else go(term);
  };
  const clearRecent = () => { try { localStorage.removeItem(RECENT_KEY); } catch { /* ignore */ } setRecent([]); };

  return (
    <div className="absolute inset-x-0 top-full border-t border-zinc-100 bg-white shadow-xl">
      <div className="mx-auto flex max-h-[calc(100dvh-3.5rem)] max-w-3xl flex-col px-3 sm:max-h-[75vh] sm:px-4">
        <form role="search" action="/shop" onSubmit={submit} className="flex items-center gap-2 py-3">
          <div className="relative flex-1">
            <Search size={18} strokeWidth={1.8} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input ref={input} name="q" type="search" enterKeyHint="search" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKeyDown}
              className="h-12 w-full rounded-full border border-zinc-300 bg-zinc-50 pl-10 pr-10 text-[16px] text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:ring-2 focus:ring-zinc-200 [&::-webkit-search-cancel-button]:hidden"
              placeholder="Part name, bike model or part number" aria-label="Search parts" role="combobox" aria-expanded={items.length > 0} aria-controls="search-results"
              aria-activedescendant={active >= 0 ? `sr-${active}` : undefined} />
            {q && (
              <button type="button" aria-label="Clear search" onClick={() => { setQ(""); input.current?.focus(); }} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700"><X size={16} /></button>
            )}
          </div>
          <button type="button" onClick={onClose} className="px-2 text-sm text-zinc-600 hover:text-zinc-900">Close</button>
        </form>

        <div className="-mx-3 overflow-y-auto overscroll-contain px-3 pb-4 sm:-mx-4 sm:px-4">
          {term.length < 2 ? (
            <div className="space-y-5 pt-1">
              {recent.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Recent searches <button type="button" onClick={clearRecent} className="font-normal normal-case tracking-normal text-zinc-500 hover:text-zinc-900">Clear</button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recent.map((r) => <button key={r} type="button" onClick={() => go(r)} className="flex items-center gap-1.5 rounded-full border border-zinc-200 px-3 py-1.5 text-sm text-zinc-700 hover:border-zinc-500"><Clock size={13} className="text-zinc-400" />{r}</button>)}
                  </div>
                </div>
              )}
              <div>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">Popular searches</div>
                <div className="flex flex-wrap gap-2">
                  {POPULAR.map((p) => <button key={p} type="button" onClick={() => go(p)} className="rounded-full bg-zinc-100 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-200">{p}</button>)}
                </div>
              </div>
              <div>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">Browse categories</div>
                <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                  {categories.map((c) => (
                    <Link key={c.slug} href={catHref(c.slug)} onClick={onClose} className="flex items-center gap-2.5 rounded-md px-2 py-2 text-sm text-zinc-700 hover:bg-zinc-50">
                      <Icon name={c.slug} className="h-5 w-5 shrink-0 text-zinc-400" />{c.name}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-1 flex h-5 items-center gap-2 text-xs text-zinc-500">
                {loading ? <><Loader2 size={13} className="animate-spin" /> Searching…</> : hits && `${hits.total.toLocaleString("en-IN")} ${hits.total === 1 ? "part" : "parts"} found`}
              </div>
              {items.length > 0 && (
                <ul id="search-results" role="listbox" className="divide-y divide-zinc-100">
                  {items.map((h, i) => (
                    <li key={h.slug} id={`sr-${i}`} role="option" aria-selected={i === active}>
                      <Link href={`/product/${h.slug}`} onClick={() => { remember(term); onClose(); }} onMouseEnter={() => setActive(i)}
                        className={`flex items-center gap-3 rounded-md px-2 py-2.5 ${i === active ? "bg-zinc-50" : ""}`}>
                        <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded bg-[#f4f4f4]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {h.image ? <img src={h.image} alt="" loading="lazy" className="h-full w-full object-contain" /> : <Icon name="bike" className="h-6 w-6 text-zinc-300" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 text-sm leading-snug text-zinc-700"><Highlight text={h.name} q={term} /></span>
                          <span className="mt-0.5 block truncate text-xs text-zinc-400">{[h.brand, h.bikes].filter(Boolean).join(" · ")}</span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block text-sm font-medium text-zinc-900">{tk(h.price)}</span>
                          {h.compare && h.compare > h.price && <span className="block text-[11px] text-zinc-400 line-through">{tk(h.compare)}</span>}
                          <span className={`block text-[11px] ${h.inStock ? "text-emerald-700" : "text-amber-800"}`}>{h.inStock ? "In stock" : "On request"}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {hits && !loading && hits.total === 0 && (
                <div className="py-8 text-center">
                  <p className="text-sm text-zinc-700">No parts match “{term}”.</p>
                  <p className="mt-1 text-xs text-zinc-500">Try fewer words, or just the bike model (e.g. “Pulsar 150”).</p>
                  <Link href="#contact" onClick={onClose} className="mt-3 inline-block text-sm text-[#0078cf] hover:underline">Can&apos;t find it? Ask us — we&apos;ll source it</Link>
                </div>
              )}
              {hits && hits.total > 0 && (
                <button type="button" onClick={() => go(term)} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-full border border-zinc-300 py-2.5 text-sm text-zinc-800 hover:border-zinc-700">
                  See all {hits.total.toLocaleString("en-IN")} results for “{term}” <ArrowRight size={15} />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
