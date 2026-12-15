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
