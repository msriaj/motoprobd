import { cache } from "react";
import { db } from "@/lib/db";
import { BIKE_MODELS, MIN_PARTS } from "@/lib/bikes";

/** Parts per bike model (one query over the "compatible bikes" lists). Only models with MIN_PARTS or more. */
export const bikeCounts = cache(async () => {
  const rows = await db.product.findMany({ where: { isActive: true, compatibleBikes: { not: "" } }, select: { compatibleBikes: true } });
  const counts = new Map<string, number>();
  for (const m of BIKE_MODELS) {
    const ps = m.match.map((p) => p.toLowerCase());
    const n = rows.filter((r) => { const l = r.compatibleBikes.toLowerCase(); return ps.some((p) => l.includes(p)); }).length;
    if (n >= MIN_PARTS) counts.set(m.slug, n);
  }
  return counts;
});

/** Parts per bike model and part type: slug → category slug → count (models with MIN_PARTS or more only). */
export const bikeCatCounts = cache(async () => {
  const [rows, ok] = await Promise.all([
    db.product.findMany({ where: { isActive: true, compatibleBikes: { not: "" } }, select: { compatibleBikes: true, category: { select: { slug: true } } } }),
    bikeCounts(),
  ]);
  const out = new Map<string, Map<string, number>>();
  for (const m of BIKE_MODELS) {
    if (!ok.has(m.slug)) continue;
    const ps = m.match.map((p) => p.toLowerCase());
    const per = new Map<string, number>();
    for (const r of rows) {
      const l = r.compatibleBikes.toLowerCase();
      if (ps.some((p) => l.includes(p))) per.set(r.category.slug, (per.get(r.category.slug) ?? 0) + 1);
    }
    out.set(m.slug, per);
  }
  return out;
});
