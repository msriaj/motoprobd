import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { toNum } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { PurchaseForm } from "./PurchaseForm";

export default async function NewPurchase({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  const [suppliers, products] = await Promise.all([
    db.supplier.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.product.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, sku: true, costPrice: true, stock: true, reorderLevel: true } }),
  ]);
  return (
    <>
      <PageHeader title="New purchase" sub="Add the parts you are buying. Receiving adds them to stock." />
      <PurchaseForm suppliers={suppliers} defaultSupplier={one(sp.supplier)}
        products={products.map((p) => ({ ...p, costPrice: toNum(p.costPrice) }))} />
    </>
  );
}
