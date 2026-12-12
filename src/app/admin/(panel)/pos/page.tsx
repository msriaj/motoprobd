import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { toNum } from "@/lib/format";
import { PosClient } from "./PosClient";
import { CASHIER_MAX_DISCOUNT_PCT } from "@/lib/services/sales";
import { dealerPrice } from "@/lib/wholesale";
import { type SP, one } from "@/lib/flash";

export const metadata = { title: "POS" };

export default async function PosPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser();
  const sp = await searchParams;
  const [products, tiers, dealers] = await Promise.all([
    db.product.findMany({
      where: { isActive: true }, orderBy: { name: "asc" },
      select: { id: true, name: true, sku: true, barcode: true, brand: true, compatibleBikes: true, salePrice: true, costPrice: true, stock: true },
    }),
    db.dealerTier.findMany({ orderBy: { discountPct: "asc" } }),
    db.customer.findMany({
      where: { isDealer: true }, orderBy: [{ shopName: "asc" }, { name: "asc" }],
      select: { id: true, name: true, shopName: true, phone: true, tierId: true, creditLimit: true, balanceDue: true },
    }),
  ]);
  // Dealer prices per tier are worked out here, so cost prices never reach the browser.
  const tierIdx = new Map(tiers.map((t, i) => [t.id, i]));
  return (
    <PosClient
      maxDiscountPct={user.role === "CASHIER" ? CASHIER_MAX_DISCOUNT_PCT : null}
      canOverLimit={user.role !== "CASHIER"}
      initialDealer={one(sp.dealer)}
      tiers={tiers.map((t) => ({ name: t.name, pct: toNum(t.discountPct) }))}
      dealers={dealers.filter((d) => d.tierId && tierIdx.has(d.tierId)).map((d) => ({
        id: d.id, label: d.shopName ? `${d.shopName} (${d.name})` : d.name, phone: d.phone, tier: tierIdx.get(d.tierId!)!,
        limit: toNum(d.creditLimit), due: toNum(d.balanceDue),
      }))}
      products={products.map(({ costPrice, ...p }) => {
        const retail = toNum(p.salePrice), cost = toNum(costPrice);
        return { ...p, salePrice: retail, noCost: !(cost > 0), tierPrices: tiers.map((t) => dealerPrice(retail, cost, toNum(t.discountPct))) };
      })}
    />
  );
}
