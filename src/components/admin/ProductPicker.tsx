"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Search, Package, ScanBarcode } from "lucide-react";
import type { ProductHit } from "@/lib/services/productSearch";

const tk = (n: number) => "৳" + Math.round(n).toLocaleString("en-IN");

/**
 * Searchable product picker for admin forms: type a name, SKU, brand, bike model or scan a barcode.
 * Arrow keys + Enter to choose; an exact SKU/barcode match is picked straight away (scanner friendly).
 * Results come from the server, so it stays fast with thousands of products.
 */
export function ProductPicker({ onPick, placeholder = "Search by name, SKU, brand, bike or scan barcode…", exclude = [], activeOnly = false, show = "cost", autoFocus }: {
  onPick: (p: ProductHit) => void; placeholder?: string; exclude?: string[]; activeOnly?: boolean; show?: "cost" | "price"; autoFocus?: boolean;
}) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<ProductHit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const seq = useRef(0);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const id = ++seq.current;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/admin/api/product-search?q=${encodeURIComponent(q)}${activeOnly ? "&active=1" : ""}`);
        const data: ProductHit[] = r.ok ? await r.json() : [];
        if (id === seq.current) { setHits(data); setActive(0); }
      } finally { if (id === seq.current) setLoading(false); }
    }, q ? 180 : 0);
    return () => clearTimeout(t);
  }, [q, open, activeOnly]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const list = hits.filter((h) => !exclude.includes(h.id));
  const choose = (p?: ProductHit) => { if (!p) return; onPick(p); setQ(""); setOpen(false); setActive(0); };

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, list.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Escape") setOpen(false);
    else if (e.key === "Enter") {
      e.preventDefault();
      const s = q.trim().toLowerCase();
      const exact = list.find((h) => h.sku.toLowerCase() === s || (h.barcode ?? "") === q.trim());
      choose(exact ?? list[active]);
    }
  }

  return (
    <div ref={box} className="relative w-full">
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
        <input className="input pl-9 pr-9" value={q} placeholder={placeholder} autoFocus={autoFocus} role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list"
          onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKey} />
        <ScanBarcode size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-300" />
      </div>
      {open && (
        <div className="absolute z-30 mt-1 max-h-[420px] w-full overflow-y-auto rounded-lg border border-zinc-200 bg-white shadow-xl" role="listbox" id={listId}>
          {list.map((p, i) => {
            const low = p.stock <= p.reorderLevel;
            return (
              <button key={p.id} type="button" role="option" aria-selected={i === active} onMouseEnter={() => setActive(i)} onClick={() => choose(p)}
                className={`flex w-full items-center gap-3 border-b border-zinc-100 px-3 py-2 text-left last:border-0 ${i === active ? "bg-zinc-100" : "hover:bg-zinc-50"}`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded border border-zinc-100 bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.image ? <img src={p.image} alt="" className="h-full w-full object-contain" loading="lazy" /> : <Package size={18} className="text-zinc-300" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-zinc-900">{p.name}{!p.isActive && <span className="ml-1.5 text-xs font-normal text-zinc-400">(inactive)</span>}</span>
                  <span className="block truncate text-xs text-zinc-500"><span className="font-mono">{p.sku}</span>{p.brand && ` · ${p.brand}`} · {p.category}</span>
                </span>
                <span className="shrink-0 text-right text-xs">
                  <span className={`block font-medium ${p.stock <= 0 ? "text-red-600" : low ? "text-amber-600" : "text-emerald-700"}`}>{p.stock <= 0 ? "Out of stock" : `${p.stock} in stock`}</span>
                  <span className="block text-zinc-500">{show === "cost" ? `cost ${tk(p.costPrice)} · sells ${tk(p.salePrice)}` : tk(p.salePrice)}</span>
                </span>
              </button>
            );
          })}
          {!list.length && <div className="px-3 py-4 text-sm text-zinc-500">{loading ? "Searching…" : q ? `No product matches "${q}"` : "Start typing to search"}</div>}
          {list.length > 0 && <div className="sticky bottom-0 border-t border-zinc-100 bg-zinc-50 px-3 py-1.5 text-[11px] text-zinc-500">↑↓ to move · Enter to add · {list.length === 20 ? "showing first 20 — type more to narrow" : `${list.length} found`}</div>}
        </div>
      )}
    </div>
  );
}
