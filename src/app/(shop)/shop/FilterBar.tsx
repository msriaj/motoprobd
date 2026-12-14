"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, SlidersHorizontal } from "lucide-react";

type V = { q: string; cat: string; sort: string; brand: string; price: string; stock: string; sale: string; premium: string };

/** GP-shop style select: filled light grey, no border, small chevron. */
function Select({ label, value, onChange, className = "", children }: { label: string; value: string; onChange: (v: string) => void; className?: string; children: React.ReactNode }) {
  return (
    <div className={`relative ${className}`}>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full cursor-pointer appearance-none truncate rounded-md bg-[#f5f5f5] pl-3 pr-8 text-sm text-zinc-900 outline-none focus:ring-2 focus:ring-zinc-300">
        {children}
      </select>
      <ChevronDown size={16} strokeWidth={2} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-700" />
    </div>
  );
}

function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 whitespace-nowrap text-sm text-zinc-900">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="grid h-5 w-5 place-items-center rounded-[2px] border-2 border-[#d6d6d6] text-white peer-checked:border-red-600 peer-checked:bg-red-600 peer-focus-visible:ring-2 peer-focus-visible:ring-zinc-300">
        {checked && <Check size={13} strokeWidth={3} />}
      </span>
      {label}
    </label>
  );
}

export function FilterBar({ categories, brands, ranges, values }: { categories: { name: string; slug: string }[]; brands: string[]; ranges: Record<string, string>; values: V }) {
  const router = useRouter();
  const set = (k: keyof V, v: string) => {
    const next = { ...values, [k]: v };
    const qs = new URLSearchParams(Object.entries(next).filter(([, x]) => x)).toString();
    router.push(`/shop${qs ? `?${qs}` : ""}`);
  };
  const hasFilter = values.premium || values.cat || values.brand || values.price || values.stock || values.sale || values.q;
  const active = [values.cat, values.brand, values.price, values.stock, values.sale].filter(Boolean).length;
  // Phones: filters fold into one button so the products start on the first screen.
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-zinc-200 px-3 py-2.5 lg:flex lg:items-center lg:gap-3">
      <div id="shop-filters" className={`${open ? "grid" : "hidden"} mb-2.5 grid-cols-2 items-center gap-2.5 sm:mb-0 sm:grid sm:grid-cols-3 lg:flex lg:min-w-0 lg:flex-1 lg:gap-3`}>
        <span className="col-span-2 hidden whitespace-nowrap text-base text-zinc-900 sm:col-span-3 sm:block lg:col-span-1">Filter by:</span>
        <Select label="Category" className="lg:w-44 lg:min-w-0 lg:shrink" value={values.cat} onChange={(v) => set("cat", v)}>
          <option value="">All Categories</option>{categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </Select>
        <Select label="Brand" className="lg:w-40 lg:min-w-0 lg:shrink" value={values.brand} onChange={(v) => set("brand", v)}>
          <option value="">All Brands</option>{brands.map((b) => <option key={b} value={b}>{b}</option>)}
        </Select>
        <Select label="Price range" className="col-span-2 sm:col-span-1 lg:w-44 lg:min-w-0 lg:shrink" value={values.price} onChange={(v) => set("price", v)}>
          <option value="">Any Price Range</option>{Object.entries(ranges).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </Select>
        <div className="col-span-2 flex items-center gap-4 sm:col-span-3 lg:col-span-1">
          <div className="flex gap-4 lg:flex-col lg:gap-1">
            <Checkbox label="In stock only" checked={values.stock === "1"} onChange={(c) => set("stock", c ? "1" : "")} />
            <Checkbox label="On sale only" checked={values.sale === "1"} onChange={(c) => set("sale", c ? "1" : "")} />
          </div>
          {hasFilter && <button type="button" className="text-base text-[#0078cf] hover:underline" onClick={() => router.push("/shop")}>Reset</button>}
        </div>
      </div>
      <div className={`flex items-center gap-3 sm:mt-2.5 sm:border-t sm:border-zinc-200 sm:pt-2.5 lg:mt-0 lg:shrink-0 lg:self-stretch lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0 ${open ? "border-t border-zinc-200 pt-2.5" : ""}`}>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="shop-filters"
          className="flex h-10 shrink-0 items-center gap-2 rounded-md border border-zinc-300 px-3 text-sm text-zinc-900 sm:hidden">
          <SlidersHorizontal size={16} /> Filters{active > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-xs text-white">{active}</span>}
        </button>
        <span className="hidden whitespace-nowrap text-base text-zinc-900 sm:inline">Sort by:</span>
        <Select label="Sort" className="flex-1 lg:w-40 lg:flex-none" value={values.sort} onChange={(v) => set("sort", v)}>
          <option value="">{values.q ? "Best match" : "Newest"}</option><option value="price_asc">Price: Low to High</option><option value="price_desc">Price: High to Low</option><option value="name">Name</option>
        </Select>
      </div>
    </div>
  );
}
