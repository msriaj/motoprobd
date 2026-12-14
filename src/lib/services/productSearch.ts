import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { toNum } from "@/lib/format";

export type ProductHit = {
  id: string; name: string; sku: string; barcode: string | null; brand: string; category: string;
  stock: number; reorderLevel: number; costPrice: number; salePrice: number; image: string | null; isActive: boolean; featured: boolean;
};

export const thumb = (url: string | null) => {
  if (!url) return null;
  const up = /^\/uploads\/([\w.-]+\.webp)$/i.exec(url);
  if (up) return `/uploads/w400/${up[1]}`;
  const m = /^\/products\/([^/]+)\.(png|jpe?g|webp)$/i.exec(url);
  return m ? `/products/w400/${m[1]}.webp` : url;
};

/**
 * Staff product search: every word must match name, SKU, barcode, brand, category or compatible bikes
 * ("pad pulsar" finds brake pads for Pulsar). Exact SKU/barcode matches come first (barcode scanners).
 */
export async function searchProducts(q: string, opts: { limit?: number; activeOnly?: boolean; lowStock?: boolean } = {}): Promise<ProductHit[]> {
  const words = q.trim().split(/\s+/).filter(Boolean).slice(0, 6);
  const and: Prisma.ProductWhereInput[] = words.map((w) => ({
    OR: [
      { name: { contains: w, mode: "insensitive" } }, { sku: { contains: w, mode: "insensitive" } },
      { barcode: { contains: w, mode: "insensitive" } }, { brand: { contains: w, mode: "insensitive" } },
      { compatibleBikes: { contains: w, mode: "insensitive" } }, { category: { name: { contains: w, mode: "insensitive" } } },
    ],
  }));
  if (opts.activeOnly) and.push({ isActive: true });
  const exactWhere = q.trim() ? { OR: [{ sku: q.trim().toUpperCase() }, { barcode: q.trim() }] } : null;
  const [exact, rows] = await Promise.all([
    exactWhere ? db.product.findMany({ where: exactWhere, include: { category: true }, take: 2 }) : Promise.resolve([]),
    db.product.findMany({ where: { AND: and }, include: { category: true }, orderBy: [{ isActive: "desc" }, { name: "asc" }], take: opts.limit ?? 20 }),
  ]);
  let list = [...exact, ...rows.filter((r) => !exact.some((e) => e.id === r.id))];
  if (opts.lowStock) list = list.filter((p) => p.stock <= p.reorderLevel);
  return list.slice(0, opts.limit ?? 20).map((p) => ({
    id: p.id, name: p.name, sku: p.sku, barcode: p.barcode, brand: p.brand, category: p.category.name,
    stock: p.stock, reorderLevel: p.reorderLevel, costPrice: toNum(p.costPrice), salePrice: toNum(p.salePrice),
    image: thumb(p.imageUrl), isActive: p.isActive, featured: p.featured,
  }));
}

export type ShopHit = { slug: string; name: string; brand: string; bikes: string; price: number; compare: number | null; image: string | null; inStock: boolean };

/**
 * Shop search box suggestions: same word matching as the /shop page (name, brand, bikes, SKU, category), active
 * products only, in-stock first. Never returns cost prices. `total` is how many /shop?q= would list.
 */
export async function shopSuggest(q: string, limit = 6): Promise<{ total: number; items: ShopHit[] }> {
  const words = q.trim().split(/\s+/).filter(Boolean).slice(0, 5);
  if (!words.length) return { total: 0, items: [] };
  const where: Prisma.ProductWhereInput = {
    isActive: true,
    AND: words.map((w) => ({ OR: [
      { name: { contains: w, mode: "insensitive" } }, { brand: { contains: w, mode: "insensitive" } },
      { compatibleBikes: { contains: w, mode: "insensitive" } }, { sku: { contains: w, mode: "insensitive" } },
      { category: { name: { contains: w, mode: "insensitive" } } },
    ] })),
  };
  const [rows, total] = await Promise.all([
    db.product.findMany({ where, orderBy: [{ stock: "desc" }, { name: "asc" }], take: 60,
      select: { slug: true, name: true, brand: true, compatibleBikes: true, salePrice: true, comparePrice: true, imageUrl: true, stock: true } }),
    db.product.count({ where }),
  ]);
  // Best first: words found in the name count most, then brand / bikes; in stock breaks ties. (Category-only matches sink.)
  const score = (p: (typeof rows)[number]) => words.reduce((n, w) => {
    const re = new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    return n + (re.test(p.name) ? 3 : re.test(p.brand) || re.test(p.compatibleBikes) ? 1 : 0);
  }, 0) + (p.stock > 0 ? 0.5 : 0);
  const best = rows.map((p) => ({ p, s: score(p) })).sort((a, b) => b.s - a.s || a.p.name.localeCompare(b.p.name)).slice(0, limit).map((x) => x.p);
  return {
    total,
    items: best.map((p) => ({
      slug: p.slug, name: p.name, brand: p.brand, bikes: p.compatibleBikes, price: toNum(p.salePrice),
      compare: p.comparePrice === null ? null : toNum(p.comparePrice), image: thumb(p.imageUrl), inStock: p.stock > 0,
    })),
  };
}
