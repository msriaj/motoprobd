/**
 * Loads brand names + logos from prisma/data/brands.json (logo files live in public/brands),
 * and adds any brand already used on a product. Idempotent. Run: npm run db:import-brands
 */
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";
import path from "node:path";

const db = new PrismaClient();
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
type Row = { name: string; slug: string; logo: string | null; sortOrder: number };

async function main() {
  const rows: Row[] = JSON.parse(readFileSync(path.join(__dirname, "data/brands.json"), "utf8"));
  for (const r of rows) {
    await db.brand.upsert({
      where: { slug: r.slug },
      update: { name: r.name, logoUrl: r.logo, sortOrder: r.sortOrder, featured: !!r.logo },
      create: { name: r.name, slug: r.slug, logoUrl: r.logo, sortOrder: r.sortOrder, featured: !!r.logo },
    });
  }
  // Brands typed on products but not in the list (e.g. Exide, Rolon) — add without a logo.
  const known = new Set(rows.map((r) => r.name.toLowerCase()));
  const used = await db.product.findMany({ distinct: ["brand"], select: { brand: true } });
  let extra = 0;
  for (const { brand } of used) {
    if (!brand || known.has(brand.toLowerCase()) || brand.toLowerCase() === "universal") continue;
    await db.brand.upsert({ where: { slug: slugify(brand) }, update: {}, create: { name: brand, slug: slugify(brand) } });
    extra++;
  }
  console.log(`Brands: ${rows.length} from list (${rows.filter((r) => r.logo).length} with logos), ${extra} added from products.`);
}
main().finally(() => db.$disconnect());
