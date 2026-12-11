import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Storefront pagination.
 * Phones: big Previous / Next buttons with "Page x of y" between them (easy to tap).
 * Tablet+: centred numbered boxes, current page in red.
 */
export function ShopPager({ page, pages, base, total, per }: { page: number; pages: number; base: string; total: number; per: number }) {
  if (pages <= 1) return null;
  const sep = base.includes("?") ? "&" : "?";
  const href = (p: number) => (p === 1 ? base.replace(/[?&]$/, "") : `${base}${sep}page=${p}`);
  const from = (page - 1) * per + 1, to = Math.min(page * per, total);
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  const nav = "flex h-11 items-center justify-center gap-1 rounded-sm border text-[15px]";
  const on = "border-zinc-400 bg-white text-zinc-900 hover:border-zinc-900";
  const off = "pointer-events-none border-zinc-200 text-zinc-300";

  return (
    <nav aria-label="Pages" className="mt-10 border-t border-zinc-200 pt-6">
      {/* Phone */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:hidden">
        <Link href={href(page - 1)} aria-disabled={page <= 1} className={`${nav} ${page > 1 ? on : off}`}><ChevronLeft size={18} /> Previous</Link>
        <span className="text-center text-sm text-zinc-600">Page <b className="font-medium text-zinc-900">{page}</b> of {pages}</span>
        <Link href={href(page + 1)} aria-disabled={page >= pages} className={`${nav} ${page < pages ? on : off}`}>Next <ChevronRight size={18} /></Link>
      </div>

      {/* Tablet / desktop */}
      <div className="hidden items-center justify-center gap-2 sm:flex">
        <Link href={href(page - 1)} aria-label="Previous page" aria-disabled={page <= 1} className={`${nav} w-11 ${page > 1 ? on : off}`}><ChevronLeft size={18} /></Link>
        {nums.map((n, i) => (
          <span key={n} className="flex items-center gap-2">
            {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-zinc-400">…</span>}
            <Link href={href(n)} aria-current={n === page ? "page" : undefined}
              className={`${nav} min-w-11 px-3 ${n === page ? "border-red-600 bg-red-600 text-white" : on}`}>{n}</Link>
          </span>
        ))}
        <Link href={href(page + 1)} aria-label="Next page" aria-disabled={page >= pages} className={`${nav} w-11 ${page < pages ? on : off}`}><ChevronRight size={18} /></Link>
      </div>

      <p className="mt-3 text-center text-xs text-zinc-500">Showing {from}–{to} of {total} products</p>
    </nav>
  );
}
