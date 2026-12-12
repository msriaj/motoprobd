/**
 * DEMO ONLY: creates ~60 days of sample showroom sales so dashboard charts have data.
 * Run: npm run db:demo-sales     Remove all data: npx prisma migrate reset
 */
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const METHODS = ["CASH", "CASH", "CASH", "BKASH", "NAGAD", "CARD"] as const;

async function main() {
  if (process.env.SEED_DEMO !== "1" || process.env.NODE_ENV === "production") { console.log("Refusing: demo sales are for local demos only (set SEED_DEMO=1, never in production)."); return; }
  if (await db.sale.count({ where: { customerName: { startsWith: "Demo " } } })) { console.log("Demo sales already exist."); return; }
  const products = await db.product.findMany({ where: { isActive: true } });
  const cashier = await db.user.findFirst({ where: { role: "CASHIER" } });
  let n = (await db.counter.findUnique({ where: { key: "INV" } }))?.value ?? 0;
  const now = Date.now();
  for (let d = 60; d >= 1; d--) {
    const perDay = 2 + Math.floor(Math.random() * 6) + (d < 30 ? 2 : 0);
    for (let k = 0; k < perDay; k++) {
      const lines = Array.from({ length: 1 + Math.floor(Math.random() * 3) }, () => {
        const p = products[Math.floor(Math.random() * products.length)];
        return { productId: p.id, name: p.name, qty: 1 + Math.floor(Math.random() * 2), price: p.salePrice, cost: p.costPrice };
      });
      const subtotal = lines.reduce((s, l) => s + Number(l.price) * l.qty, 0);
      const createdAt = new Date(now - d * 86400_000 + (10 + Math.random() * 10) * 3600_000 - 6 * 3600_000);
      n++;
      await db.sale.create({
        data: {
          invoiceNo: `INV-${String(n).padStart(6, "0")}`, channel: Math.random() < 0.25 ? "ONLINE" : "POS",
          customerName: `Demo customer ${k + 1}`, subtotal, total: subtotal, discount: 0,
          paymentMethod: METHODS[Math.floor(Math.random() * METHODS.length)], cashierId: cashier?.id, createdAt,
          items: { create: lines },
        },
      });
    }
  }
  await db.counter.upsert({ where: { key: "INV" }, create: { key: "INV", value: n }, update: { value: n } });
  console.log("Demo sales created (stock levels were not changed).");
}
main().finally(() => db.$disconnect());
