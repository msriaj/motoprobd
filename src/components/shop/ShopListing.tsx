import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ProductCard } from "@/components/shop/ProductCard";
import { Breadcrumb, PageTitle } from "@/components/shop/bits";
import { ShopPager } from "@/components/shop/ShopPager";
import { one } from "@/lib/flash";
import { Truck } from "lucide-react";
import { FilterBar } from "@/app/(shop)/shop/FilterBar";
import { TrackView } from "@/components/shop/Analytics";
import { brandByName } from "@/lib/brands";
import { getHome, getSite, shareImage } from "@/lib/cms";
import { autoBrand, autoCategory, clip, metaTitle } from "@/lib/seo";
import { brandHref, catHref } from "@/lib/links";

/**
 * The product listing behind /shop, /category/<slug> and /brand/<slug>.
 * The clean pages pass their category or brand in `sp`; `path` is the page's own address (for paging links).
 */

const PER = 24;
const PRICE_RANGES: Record<string, { label: string; gte?: number; lt?: number }> = {
  "0-500": { label: "Under TK 500", lt: 500 },
  "500-1000": { label: "TK 500 – 1,000", gte: 500, lt: 1000 },
  "1000-3000": { label: "TK 1,000 – 3,000", gte: 1000, lt: 3000 },
  "3000+": { label: "TK 3,000 & above", gte: 3000 },
};

type Params = Record<string, string | string[] | undefined>;

export async function shopMetadata(sp: Params): Promise<Metadata> {
  const q = one(sp.q), cat = one(sp.cat), brand = one(sp.brand), premium = one(sp.premium) === "1";
  const [c, site] = await Promise.all([cat ? db.category.findUnique({ where: { slug: cat }, include: { _count: { select: { products: { where: { isActive: true } } } } } }) : null, getSite()]);
  const b = !c && brand ? await brandByName(brand) : null;
  const s = site.seo;
  const auto = c ? autoCategory(c, site.name) : b ? autoBrand(b, site.name)
    : q ? { title: `${clip(q, 40)} parts price in BD`, description: clip(`Search results for “${q}”: motorcycle parts with prices in Bangladesh at ${site.name}, Uttara, Dhaka. Delivery all over BD.`, 160) }
    : premium ? { title: "Premium aftermarket motorcycle parts in Bangladesh", description: "Performance upgrades from racing brands like Brembo, Akrapovic, Racing Boy and Project One, with prices in Bangladesh. Delivery all over BD." }
    : { title: "Shop motorcycle parts online", description: "Browse genuine motorcycle parts, helmets and accessories with prices in Bangladesh. Delivery all over BD." };
  const customTitle = c ? c.metaTitle : b ? b.metaTitle : q || premium ? "" : s.shopTitle;
  const description = (c ? c.metaDescription : b ? b.metaDescription : q || premium ? "" : s.shopDescription) || auto.description || undefined;
  const title = metaTitle(customTitle, auto.title, site.name);
  const canonical = c ? catHref(c.slug) : b ? brandHref(b.name) : premium ? "/premium" : "/shop";
  // A category or brand page with extra filters, sorting or paging points Google at the plain page.
  const filtered = Boolean((c || b || premium) && (q || (c && brand) || (premium && (c || b)) || one(sp.sort) || one(sp.price) || one(sp.stock) || one(sp.sale) || one(sp.page)));
  const og = { title: customTitle || `${auto.title} | ${site.name}`, description, url: canonical };
  return {
    title, description, alternates: { canonical },
    ...((q && !c && !b) || filtered ? { robots: { index: false, follow: true } } : {}), // search results pages shouldn't be indexed
    openGraph: { ...og, images: [shareImage(site)] }, twitter: { card: "summary_large_image", title: og.title, description, images: [shareImage(site)] },
  };
}

export async function ShopListing({ sp, path = "/shop", fixed = "" }: { sp: Params; path?: string; fixed?: "cat" | "brand" | "premium" | "" }) {
  const q = one(sp.q).trim(), cat = one(sp.cat), sort = one(sp.sort), brand = one(sp.brand), price = one(sp.price), stock = one(sp.stock), sale = one(sp.sale);
  const premium = one(sp.premium) === "1" ? "1" : "";
  const premiumBrands = premium ? (await getHome()).premium.brands : [];
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const words = q.split(/\s+/).filter(Boolean).slice(0, 5);
  const range = PRICE_RANGES[price];
  const where: Prisma.ProductWhereInput = {
    isActive: true,
    ...(cat ? { category: { slug: cat } } : {}),
    ...(brand ? { brand: { equals: brand, mode: "insensitive" as const } } : premium ? { brand: { in: premiumBrands, mode: "insensitive" as const } } : {}),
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
  // Searches with no sort chosen: best match first (words in the name count most), in stock breaks ties.
  const bestMatch = words.length > 0 && !sort;
  const pageItems = async () => {
    if (!bestMatch) {
      // Parts with a photo come first, then those still waiting for one (same order inside each group).
      const withPhoto: Prisma.ProductWhereInput = { AND: [where, { imageUrl: { not: null } }] };
      const noPhoto: Prisma.ProductWhereInput = { AND: [where, { imageUrl: null }] };
      const skip = (page - 1) * PER;
      const nPhoto = await db.product.count({ where: withPhoto });
      const first = skip < nPhoto ? await db.product.findMany({ where: withPhoto, include: { category: true }, orderBy, skip, take: PER }) : [];
      const rest = PER - first.length;
      const second = rest > 0 ? await db.product.findMany({ where: noPhoto, include: { category: true }, orderBy, skip: Math.max(0, skip - nPhoto), take: rest }) : [];
      return [...first, ...second];
    }
    const rows = await db.product.findMany({ where, select: { id: true, name: true, brand: true, compatibleBikes: true, stock: true, imageUrl: true }, take: 2000 });
    const res = words.map((w) => new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
    const score = (r: (typeof rows)[number]) =>
      res.reduce((n, re) => n + (re.test(r.name) ? 3 : re.test(r.brand) || re.test(r.compatibleBikes) ? 1 : 0), 0) + (r.stock > 0 ? 0.5 : 0) + (r.imageUrl ? 0.25 : 0);
    const ids = rows.map((r) => ({ id: r.id, s: score(r), n: r.name })).sort((a, b) => b.s - a.s || a.n.localeCompare(b.n))
      .slice((page - 1) * PER, page * PER).map((r) => r.id);
    const got = await db.product.findMany({ where: { id: { in: ids } }, include: { category: true } });
    return ids.map((id) => got.find((g) => g.id === id)!).filter(Boolean);
  };
  const [items, count, cats, brands] = await Promise.all([
    pageItems(),
    db.product.count({ where }),
    db.category.findMany({ where: { products: { some: { isActive: true } } }, orderBy: { name: "asc" }, select: { name: true, slug: true } }),
    db.product.findMany({ where: { isActive: true }, distinct: ["brand"], select: { brand: true }, orderBy: { brand: "asc" } }),
  ]);
  const active = cats.find((c) => c.slug === cat);
  const brandRow = brand ? await brandByName(brand) : null;
  const brandName = brandRow?.name ?? brand;
  const premiumTitle = premium ? (await getHome()).premium.title : "";
  const title = active ? active.name : brand ? brandName : q ? `“${q}”` : premium ? premiumTitle : "All Parts";
  // Paging links keep the filters, minus the one already in the page's address.
  const qs = new URLSearchParams(Object.entries({ q, cat, sort, brand, price, stock, sale, premium }).filter(([k, v]) => v && k !== fixed)).toString();
  return (
    <>
      <Breadcrumb items={[{ label: "Home", href: "/" }, ...(active ? [{ label: "Shop", href: "/shop" }, { label: active.name }]
        : brand ? [{ label: "Brands", href: "/brands" }, { label: brandName }]
        : [{ label: "Shop", href: "/shop" }, ...(q ? [{ label: `Search: ${q}` }] : premium ? [{ label: premiumTitle }] : [])])]} />
      {brandRow?.logoUrl && !active && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={brandRow.logoUrl} alt={`${brandRow.name} logo`} className="mx-auto mt-2 h-14 max-w-[200px] object-contain" />
      )}
      {q && page === 1 && <TrackView search={q} />}
      <PageTitle sub={`${count} product${count === 1 ? "" : "s"}`}>{title}</PageTitle>
      <div className="mx-auto max-w-7xl px-4">
        <FilterBar categories={cats} brands={brands.map((b) => b.brand).filter(Boolean)} ranges={Object.fromEntries(Object.entries(PRICE_RANGES).map(([k, v]) => [k, v.label]))}
          values={{ q, cat, sort, brand, price, stock, sale, premium }} />
        <div className="my-5 hidden items-center justify-center gap-2 border border-sky-200 sm:flex bg-sky-50 px-4 py-3 text-center text-sm text-sky-900">
          <Truck size={18} className="shrink-0" /> Delivery all over Bangladesh · Free delivery over TK 5,000
        </div>
        <h2 className="sr-only">Products</h2>
        {items.length ? (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-0 md:grid-cols-3 lg:grid-cols-4">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        ) : (
          <div className="mt-4 border border-dashed border-zinc-300 p-12 text-center text-zinc-600 sm:mt-0">No parts found. Try another bike model, or tap the help button — we can source it for you.</div>
        )}
        <ShopPager page={page} pages={Math.ceil(count / PER)} total={count} per={PER} base={qs ? `${path}?${qs}` : path} />
      </div>
    </>
  );
}
