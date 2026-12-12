import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { toNum } from "@/lib/format";
import { PosClient } from "./PosClient";
import { CASHIER_MAX_DISCOUNT_PCT } from "@/lib/services/sales";

export const metadata = { title: "POS" };

export default async function PosPage() {
  const user = await requireUser();
  const products = await db.product.findMany({
    where: { isActive: true }, orderBy: { name: "asc" },
    select: { id: true, name: true, sku: true, barcode: true, brand: true, compatibleBikes: true, salePrice: true, stock: true },
  });
  return <PosClient maxDiscountPct={user.role === "CASHIER" ? CASHIER_MAX_DISCOUNT_PCT : null} products={products.map((p) => ({ ...p, salePrice: toNum(p.salePrice) }))} />;
}
