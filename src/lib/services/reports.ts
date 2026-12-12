import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { toNum } from "@/lib/format";

export async function profitAndLoss(from: Date, to: Date) {
  const range = { gte: from, lt: to };
  const [sales, cogsRow, expenses, byChannel, expenseByCat] = await Promise.all([
    db.sale.aggregate({ where: { createdAt: range }, _sum: { subtotal: true, discount: true, deliveryCharge: true, total: true } }),
    db.$queryRaw<{ cogs: Prisma.Decimal | null }[]>`
      SELECT SUM(si.qty * si.cost) AS cogs FROM "SaleItem" si JOIN "Sale" s ON s.id = si."saleId"
      WHERE s."createdAt" >= ${from} AND s."createdAt" < ${to}`,
    db.expense.aggregate({ where: { date: range }, _sum: { amount: true } }),
    db.sale.groupBy({ by: ["channel"], where: { createdAt: range }, _sum: { total: true }, _count: true }), // totals net of credit notes
    db.expense.groupBy({ by: ["category"], where: { date: range }, _sum: { amount: true }, orderBy: { _sum: { amount: "desc" } } }),
  ]);
  const netSales = toNum(sales._sum.subtotal) - toNum(sales._sum.discount);
  const cogs = toNum(cogsRow[0]?.cogs);
  const delivery = toNum(sales._sum.deliveryCharge);
  const exp = toNum(expenses._sum.amount);
  const grossProfit = netSales - cogs;
  return {
    invoices: await db.sale.count({ where: { createdAt: range, kind: "SALE" } }),
    returns: toNum((await db.sale.aggregate({ where: { createdAt: range, kind: "RETURN" }, _sum: { total: true } }))._sum.total),
    grossSales: toNum(sales._sum.subtotal),
    discount: toNum(sales._sum.discount),
    netSales, cogs, grossProfit, delivery, expenses: exp,
    netProfit: grossProfit + delivery - exp,
    byChannel: byChannel.map((c) => ({ channel: c.channel, total: toNum(c._sum.total), count: c._count })),
    expenseByCat: expenseByCat.map((e) => ({ category: e.category, amount: toNum(e._sum.amount) })),
  };
}

export async function dailySales(from: Date, to: Date) {
  const rows = await db.$queryRaw<{ day: string; total: Prisma.Decimal; count: bigint }[]>`
    SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM-DD') AS day,
           SUM(total) AS total, COUNT(*) AS count
    FROM "Sale" WHERE "createdAt" >= ${from} AND "createdAt" < ${to}
    GROUP BY 1 ORDER BY 1`;
  return rows.map((r) => ({ day: r.day, total: toNum(r.total), count: Number(r.count) }));
}

export async function topProducts(from: Date, to: Date, limit = 10) {
  const rows = await db.$queryRaw<{ name: string; qty: bigint; revenue: Prisma.Decimal; profit: Prisma.Decimal }[]>`
    SELECT si.name, SUM(si.qty) AS qty, SUM(si.qty * si.price) AS revenue, SUM(si.qty * (si.price - si.cost)) AS profit
    FROM "SaleItem" si JOIN "Sale" s ON s.id = si."saleId"
    WHERE s."createdAt" >= ${from} AND s."createdAt" < ${to}
    GROUP BY si."productId", si.name ORDER BY revenue DESC LIMIT ${limit}`;
  return rows.map((r) => ({ name: r.name, qty: Number(r.qty), revenue: toNum(r.revenue), profit: toNum(r.profit) }));
}

export async function stockValuation() {
  const r = await db.$queryRaw<{ cost: Prisma.Decimal | null; retail: Prisma.Decimal | null; units: bigint | null }[]>`
    SELECT SUM(stock * "costPrice") AS cost, SUM(stock * "salePrice") AS retail, SUM(stock) AS units
    FROM "Product" WHERE "isActive" = true`;
  return { cost: toNum(r[0]?.cost), retail: toNum(r[0]?.retail), units: Number(r[0]?.units ?? 0) };
}

export async function lowStock(limit = 50) {
  return db.$queryRaw<{ id: string; name: string; sku: string; stock: number; reorderLevel: number }[]>`
    SELECT id, name, sku, stock, "reorderLevel" FROM "Product"
    WHERE "isActive" = true AND stock <= "reorderLevel" ORDER BY stock ASC LIMIT ${limit}`;
}

/** Number of active products at or below their reorder level (the dashboard list itself is capped). */
export async function lowStockCount() {
  const r = await db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM "Product" WHERE "isActive" = true AND stock <= "reorderLevel"`;
  return Number(r[0]?.n ?? 0);
}
