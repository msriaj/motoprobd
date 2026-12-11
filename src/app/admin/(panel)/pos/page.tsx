import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { toNum } from "@/lib/format";
import { PosClient } from "./PosClient";

export const metadata = { title: "POS" };

export default async function PosPage() {
  await requireUser();
  const products = await db.product.findMany({
    where: { isActive: true }, orderBy: { name: "asc" },
    select: { id: true, name: true, sku: true, barcode: true, brand: true, compatibleBikes: true, salePrice: true, stock: true },
  });
  return <PosClient products={products.map((p) => ({ ...p, salePrice: toNum(p.salePrice) }))} />;
}
