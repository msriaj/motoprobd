/* eslint-disable @next/next/no-img-element */
import Link from "next/link";

export type BrandLite = { name: string; slug: string; logoUrl: string | null };
export const brandHref = (name: string) => `/shop?brand=${encodeURIComponent(name)}`;

/** White logo tile (GP-style card) linking to the brand's products. */
export function BrandTile({ b, count }: { b: BrandLite; count?: number }) {
  return (
    <Link href={brandHref(b.name)} className="group flex flex-col items-center justify-center gap-2 border border-zinc-200 bg-white p-4 transition hover:border-zinc-400">
      <div className="flex h-14 w-full items-center justify-center">
        {b.logoUrl
          ? <img src={b.logoUrl} alt={`${b.name} logo`} width={160} height={48} loading="lazy" className="h-auto max-h-12 max-w-[80%] object-contain grayscale-[30%] transition group-hover:grayscale-0" />
          : <span className="text-lg font-semibold tracking-tight text-zinc-700">{b.name}</span>}
      </div>
      <div className="text-center text-xs text-zinc-600">{b.name}{count !== undefined && <span className="text-zinc-400"> · {count} {count === 1 ? "item" : "items"}</span>}</div>
    </Link>
  );
}
