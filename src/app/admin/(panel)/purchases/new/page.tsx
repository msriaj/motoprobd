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
    // only low-stock items are sent to the page (for the "add all low-stock" button); the rest are searched on demand
    db.$queryRaw<{ id: string; name: string; sku: string; brand: string; costPrice: unknown; stock: number; reorderLevel: number }[]>`
      SELECT id, name, sku, brand, "costPrice", stock, "reorderLevel" FROM "Product" WHERE "isActive" AND stock <= "reorderLevel" ORDER BY name LIMIT 300`,
  ]);
  return (
    <>
      <PageHeader title="New purchase" sub="Add the parts you are buying. Receiving adds them to stock." />
      <PurchaseForm suppliers={suppliers} defaultSupplier={one(sp.supplier)}
        lowStock={products.map((p) => ({ ...p, costPrice: toNum(p.costPrice as number) }))} />
    </>
  );
}
