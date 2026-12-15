import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { bikeCatCounts, bikeCounts } from "@/lib/bikeCounts";
import { MIN_COMBO } from "@/lib/bikes";
import { catHref, brandHref } from "@/lib/links";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.APP_URL ?? "https://motoprobd.com";
  const [products, cats, pages, brands, bikes, combos] = await Promise.all([
    db.product.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
    db.category.findMany({ where: { products: { some: { isActive: true } } }, select: { slug: true } }),
    db.page.findMany({ where: { published: true }, select: { slug: true, updatedAt: true, isGuide: true } }),
    db.product.findMany({ where: { isActive: true, brand: { not: "" } }, distinct: ["brand"], select: { brand: true } }),
    bikeCounts(),
    bikeCatCounts(),
  ]);
  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: `${base}/shop`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/brands`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/bike`, changeFrequency: "weekly", priority: 0.8 },
    ...[...bikes.keys()].map((slug) => ({ url: `${base}/bike/${slug}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...[...combos].flatMap(([slug, per]) => [...per].filter(([, n]) => n >= MIN_COMBO).map(([cat]) => ({ url: `${base}/bike/${slug}/${cat}`, changeFrequency: "weekly" as const, priority: 0.7 }))),
    { url: `${base}/shop?premium=1`, changeFrequency: "weekly", priority: 0.7 },
    ...cats.map((c) => ({ url: `${base}${catHref(c.slug)}`, priority: 0.7 })),
    ...brands.map((b) => ({ url: `${base}${brandHref(b.brand)}`, priority: 0.6 })),
    ...(pages.some((p) => p.isGuide) ? [{ url: `${base}/guides`, changeFrequency: "weekly" as const, priority: 0.6 }] : []),
    ...pages.map((p) => ({ url: `${base}${p.isGuide ? "/guides" : ""}/${p.slug}`, lastModified: p.updatedAt, priority: p.isGuide ? 0.6 : 0.4 })),
    ...products.map((p) => ({ url: `${base}/product/${p.slug}`, lastModified: p.updatedAt, priority: 0.8 })),
  ];
}
