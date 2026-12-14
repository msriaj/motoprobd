import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { toNum } from "@/lib/format";
import { tk } from "@/lib/site";
import { Icon } from "./icons";

type P = Prisma.ProductGetPayload<{ include: { category: true } }>;

export function WarrantyBadge({ months, big }: { months: number; big?: boolean }) {
  if (!months) return null;
  const n = months % 12 === 0 ? months / 12 : months;
  const unit = months % 12 === 0 ? (n === 1 ? "year" : "years") : "months";
  return (
    <span className={`absolute left-3 top-3 z-10 inline-flex items-center gap-1 rounded-sm bg-white px-1.5 py-0.5 shadow-sm ${big ? "scale-125 origin-top-left" : ""}`}>
      <span className="text-2xl font-black italic leading-none text-red-600">{n}</span>
      <span className="text-[9px] font-semibold uppercase italic leading-tight text-zinc-700">{unit}<br />warranty</span>
    </span>
  );
}

/** Local photos (/products/x.png) have small WebP copies made by scripts/optimize-images.mjs. */
function variants(url: string) {
  const up = /^\/uploads\/([\w.-]+\.webp)$/i.exec(url); // photos uploaded in admin (made in 3 sizes on upload)
  if (up) return { small: `/uploads/w400/${up[1]}`, srcSet: `/uploads/w400/${up[1]} 400w, /uploads/w800/${up[1]} 800w` };
  const m = /^\/products\/([^/]+)\.(png|jpe?g|webp)$/i.exec(url);
  if (!m) return null;
  return { small: `/products/w400/${m[1]}.webp`, srcSet: `/products/w400/${m[1]}.webp 400w, /products/w800/${m[1]}.webp 800w` };
}

/**
 * `sizes` tells the phone how wide the image shows, so it downloads the 400px or 800px copy.
 * Only the main product photo / hero is `priority` (loads first); everything else waits until scrolled near.
 */
export function ProductImage({ p, className = "", sizes = "(max-width: 640px) 50vw, 240px", priority = false }: { p: P; className?: string; sizes?: string; priority?: boolean }) {
  const v = p.imageUrl ? variants(p.imageUrl) : null;
  return p.imageUrl
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={v?.small ?? p.imageUrl} srcSet={v?.srcSet} sizes={v ? sizes : undefined} alt={p.name} width={400} height={400}
        loading={priority ? "eager" : "lazy"} decoding="async" fetchPriority={priority ? "high" : "auto"}
        className={`aspect-square h-auto w-full object-contain ${className}`} />
    : <div className={`flex aspect-square w-full items-center justify-center text-zinc-400 ${className}`}><Icon name={p.category.slug} className="h-1/2 w-1/2" /></div>;
}

export function Price({ price, compare, center, big }: { price: number; compare?: number | null; center?: boolean; big?: boolean }) {
  return (
    <div className={`flex flex-wrap items-baseline gap-x-3 ${center ? "justify-center" : ""}`}>
      <span className={big ? "text-xl" : "text-base"}>{tk(price)}</span>
      {compare && compare > price && <span className={`text-zinc-600 line-through ${big ? "text-base" : "text-xs"}`}>{tk(compare)}</span>}
    </div>
  );
}

export function ProductCard({ p }: { p: P }) {
  const price = toNum(p.salePrice);
  const compare = p.comparePrice ? toNum(p.comparePrice) : null;
  return (
    <Link href={`/product/${p.slug}`} className="group relative flex h-full flex-col bg-[#f4f4f4] p-4 transition hover:shadow-md">
      <WarrantyBadge months={p.warrantyMonths} />
      {compare && compare > price && <span className="absolute right-3 top-3 z-10 rounded-sm bg-red-600 px-1.5 py-0.5 text-[11px] font-bold text-white">−{Math.round((1 - price / compare) * 100)}%</span>}
      <div className="px-4 pt-6 transition group-hover:scale-[1.03]"><ProductImage p={p} /></div>
      <div className="mt-3 flex flex-1 flex-col text-center">
        <h3 className="line-clamp-2 text-[15px] font-medium leading-snug text-zinc-900">{p.name}</h3>
        <p className="mt-0.5 line-clamp-1 text-xs text-zinc-600">{p.brand} · {p.compatibleBikes}</p>
        <div className="mt-auto pt-2"><Price price={price} compare={compare} center /></div>
        {p.stock <= 0 && <div className="mt-1 text-xs text-amber-800">On request</div>}
      </div>
    </Link>
  );
}
