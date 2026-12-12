import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { toNum } from "@/lib/format";

export type ProductHit = {
  id: string; name: string; sku: string; barcode: string | null; brand: string; category: string;
  stock: number; reorderLevel: number; costPrice: number; salePrice: number; image: string | null; isActive: boolean; featured: boolean;
};

const thumb = (url: string | null) => {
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
