import "server-only";
import { db } from "@/lib/db";

/** Product counts per brand name (case-insensitive), active products only. */
export async function brandCounts() {
  const rows = await db.product.groupBy({ by: ["brand"], where: { isActive: true }, _count: { _all: true } });
  const m = new Map<string, number>();
  for (const r of rows) if (r.brand) m.set(r.brand.toLowerCase(), (m.get(r.brand.toLowerCase()) ?? 0) + r._count._all);
  return m;
}

export async function brandByName(name: string) {
  if (!name) return null;
  return db.brand.findFirst({ where: { name: { equals: name, mode: "insensitive" } } });
}
