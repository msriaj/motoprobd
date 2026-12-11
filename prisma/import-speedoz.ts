/**
 * Imports Speedoz (authorized supplier) helmets & spare parts from prisma/data/speedoz-products.json.
 * Motorcycles are excluded. Idempotent: matches on SKU, updates names/prices/images, never touches stock or cost.
 * New products start with stock 0 and cost 0 — receive a Purchase to set real stock and cost.
 * Run: npm run db:import-speedoz
 */
import { PrismaClient } from "@prisma/client";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

type Row = {
  wooId: number; sku: string; name: string; brand: string; category: string; compatibleBikes: string; sizes: string;
  price: number; comparePrice: number | null; description: string; imageSrc: string | null; sourceUrl: string;
};

const db = new PrismaClient();
const CATEGORY_NAMES: Record<string, string> = {
  helmets: "Helmets",
  "wheels-suspension": "Wheels & Suspension",
  "engine-parts": "Engine Parts",
  "body-lights": "Body & Lights",
  electrical: "Electrical",
  "brake-system": "Brake System",
  "chain-sprocket": "Chain & Sprocket",
};
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80);

async function main() {
  const rows: Row[] = JSON.parse(readFileSync(path.join(__dirname, "data/speedoz-products.json"), "utf8"));
  const cats: Record<string, string> = {};
  for (const [slug, name] of Object.entries(CATEGORY_NAMES)) {
    cats[slug] = (await db.category.upsert({ where: { slug }, update: {}, create: { slug, name } })).id;
  }
  let created = 0, updated = 0;
  for (const r of rows) {
    const ext = r.imageSrc?.split(".").pop()?.toLowerCase();
    const file = ext ? `${r.sku.toLowerCase()}.${ext}` : null;
    const imageUrl = file && existsSync(path.join(__dirname, "../public/products", file)) ? `/products/${file}` : null;
    const helmet = r.category === "helmets";
    const data = {
      name: r.name,
      brand: r.brand,
      categoryId: cats[r.category],
      compatibleBikes: r.compatibleBikes,
      sizes: r.sizes,
      description: r.description || `${r.brand} ${r.name}${r.compatibleBikes && !helmet ? ` for ${r.compatibleBikes}` : ""}. Genuine product from an authorized dealer, available at MotoPro, Sector 15, Uttara, Dhaka.`,
      salePrice: r.price,
      comparePrice: r.comparePrice,
      imageUrl,
      sourceUrl: r.sourceUrl,
      isActive: r.price > 0,
      warrantyMonths: 0,
    };
    const existing = await db.product.findUnique({ where: { sku: r.sku } });
    if (existing) {
      await db.product.update({ where: { id: existing.id }, data: { ...data, warrantyMonths: existing.warrantyMonths } });
      updated++;
    } else {
      await db.product.create({
        data: { ...data, sku: r.sku, slug: `${slugify(`${r.brand} ${r.name}`)}-${r.wooId}`, costPrice: 0, stock: 0, reorderLevel: helmet ? 2 : 3 },
      });
      created++;
    }
  }
  console.log(`Speedoz import done: ${created} created, ${updated} updated, ${rows.length} total.`);
}
main().finally(() => db.$disconnect());
