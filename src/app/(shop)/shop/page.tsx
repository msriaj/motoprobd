import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ProductCard } from "@/components/shop/ProductCard";
import { Breadcrumb, PageTitle } from "@/components/shop/bits";
import { ShopPager } from "@/components/shop/ShopPager";
import { type SP, one } from "@/lib/flash";
import { Truck } from "lucide-react";
import { FilterBar } from "./FilterBar";
import { brandByName } from "@/lib/brands";
import { getSite } from "@/lib/cms";
import { autoBrand, autoCategory, clip, metaTitle } from "@/lib/seo";

const PER = 24;
const PRICE_RANGES: Record<string, { label: string; gte?: number; lt?: number }> = {
  "0-500": { label: "Under TK 500", lt: 500 },
  "500-1000": { label: "TK 500 – 1,000", gte: 500, lt: 1000 },
  "1000-3000": { label: "TK 1,000 – 3,000", gte: 1000, lt: 3000 },
  "3000+": { label: "TK 3,000 & above", gte: 3000 },
};

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const sp = await searchParams;
  const q = one(sp.q), cat = one(sp.cat), brand = one(sp.brand);
  const [c, site] = await Promise.all([cat ? db.category.findUnique({ where: { slug: cat } }) : null, getSite()]);
  const b = !c && brand ? await brandByName(brand) : null;
  const s = site.seo;
  const auto = c ? autoCategory(c, site.name) : b ? autoBrand(b, site.name)
    : q ? { title: `${clip(q, 40)} parts price in BD`, description: "" }
    : { title: "Shop motorcycle parts online", description: "Browse genuine motorcycle parts, helmets and accessories with prices in Bangladesh. Cash on delivery all over BD." };
  const customTitle = c ? c.metaTitle : b ? b.metaTitle : q ? "" : s.shopTitle;
  const description = (c ? c.metaDescription : b ? b.metaDescription : q ? "" : s.shopDescription) || auto.description || undefined;
  const title = metaTitle(customTitle, auto.title);
  const canonical = c ? `/shop?cat=${cat}` : b ? `/shop?brand=${encodeURIComponent(b.name)}` : "/shop";
  const og = { title: customTitle || `${auto.title} | ${site.name}`, description, url: canonical };
  return {
    title, description, alternates: { canonical },
    ...(q && !c && !b ? { robots: { index: false, follow: true } } : {}), // search results pages shouldn't be indexed
    openGraph: og, twitter: { title: og.title, description },
  };
}

export default async function Shop({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = one(sp.q).trim(), cat = one(sp.cat), sort = one(sp.sort), brand = one(sp.brand), price = one(sp.price), stock = one(sp.stock), sale = one(sp.sale);
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const words = q.split(/\s+/).filter(Boolean).slice(0, 5);
  const range = PRICE_RANGES[price];
  const where: Prisma.ProductWhereInput = {
    isActive: true,
    ...(cat ? { category: { slug: cat } } : {}),
    ...(brand ? { brand: { equals: brand, mode: "insensitive" as const } } : {}),
    ...(range ? { salePrice: { ...(range.gte !== undefined ? { gte: range.gte } : {}), ...(range.lt !== undefined ? { lt: range.lt } : {}) } } : {}),
    ...(stock === "1" ? { stock: { gt: 0 } } : {}),
    ...(sale === "1" ? { comparePrice: { not: null } } : {}),
    AND: words.map((w) => ({ OR: [
      { name: { contains: w, mode: "insensitive" } }, { brand: { contains: w, mode: "insensitive" } },
      { compatibleBikes: { contains: w, mode: "insensitive" } }, { sku: { contains: w, mode: "insensitive" } },
      { category: { name: { contains: w, mode: "insensitive" } } },
    ] })),
  };
  const orderBy: Prisma.ProductOrderByWithRelationInput =
    sort === "price_asc" ? { salePrice: "asc" } : sort === "price_desc" ? { salePrice: "desc" } : sort === "name" ? { name: "asc" } : { createdAt: "desc" };
  const [items, count, cats, brands] = await Promise.all([
    db.product.findMany({ where, include: { category: true }, orderBy, skip: (page - 1) * PER, take: PER }),
    db.product.count({ where }),
    db.category.findMany({ where: { products: { some: { isActive: true } } }, orderBy: { name: "asc" }, select: { name: true, slug: true } }),
    db.product.findMany({ where: { isActive: true }, distinct: ["brand"], select: { brand: true }, orderBy: { brand: "asc" } }),
  ]);
  const active = cats.find((c) => c.slug === cat);
  const brandRow = brand ? await brandByName(brand) : null;
  const brandName = brandRow?.name ?? brand;
  const title = active ? active.name : brand ? brandName : q ? `“${q}”` : "All Parts";
  const qs = new URLSearchParams({ q, cat, sort, brand, price, stock, sale }).toString();
  return (
    <>
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Shop", href: "/shop" }, ...(active ? [{ label: active.name }] : brand ? [{ label: "Brands", href: "/brands" }, { label: brandName }] : q ? [{ label: `Search: ${q}` }] : [])]} />
      {brandRow?.logoUrl && !active && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={brandRow.logoUrl} alt={`${brandRow.name} logo`} className="mx-auto mt-2 h-14 max-w-[200px] object-contain" />
      )}
      <PageTitle sub={`${count} product${count === 1 ? "" : "s"}`}>{title}</PageTitle>
      <div className="mx-auto max-w-7xl px-4">
        <FilterBar categories={cats} brands={brands.map((b) => b.brand).filter(Boolean)} ranges={Object.fromEntries(Object.entries(PRICE_RANGES).map(([k, v]) => [k, v.label]))}
          values={{ q, cat, sort, brand, price, stock, sale }} />
        <div className="my-5 flex items-center justify-center gap-2 border border-sky-200 bg-sky-50 px-4 py-3 text-center text-sm text-sky-900">
          <Truck size={18} className="shrink-0" /> Cash on delivery all over Bangladesh · Free delivery over TK 5,000 · Pick up from our Sector 15, Uttara showroom
        </div>
        {items.length ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        ) : (
          <div className="border border-dashed border-zinc-300 p-12 text-center text-zinc-500">No parts found. Try another bike model, or tap the help button — we can source it for you.</div>
        )}
        <ShopPager page={page} pages={Math.ceil(count / PER)} total={count} per={PER} base={`/shop?${qs}`} />
      </div>
    </>
  );
}
