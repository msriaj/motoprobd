import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { toNum } from "@/lib/format";
import { ensureChart } from "@/lib/services/ledger";
import { PageHeader } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { PurchaseForm } from "./PurchaseForm";

export default async function NewPurchase({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  await ensureChart();
  const [suppliers, lowStock, accounts] = await Promise.all([
    db.supplier.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, phone: true, balanceDue: true } }),
    // only low-stock items are sent to the page (for the "add low-stock" button); everything else is searched on demand
    db.$queryRaw<{ id: string; name: string; sku: string; brand: string; costPrice: unknown; salePrice: unknown; stock: number; reorderLevel: number }[]>`
      SELECT id, name, sku, brand, "costPrice", "salePrice", stock, "reorderLevel" FROM "Product" WHERE "isActive" AND stock <= "reorderLevel" ORDER BY name LIMIT 300`,
    db.account.findMany({ where: { isMoney: true, active: true, system: { notIn: ["COD_REC", "SSL_CLEAR"] } }, orderBy: { code: "asc" }, select: { id: true, name: true } }),
  ]);
  return (
    <>
      <PageHeader title="New purchase" sub="Goods you buy from a supplier. Receiving adds them to stock and to what you owe the supplier."
        crumbs={[{ label: "Purchases", href: "/admin/purchases" }]} />
      <PurchaseForm defaultSupplier={one(sp.supplier)} accounts={accounts}
        suppliers={suppliers.map((s) => ({ id: s.id, name: s.name, phone: s.phone, due: toNum(s.balanceDue) }))}
        lowStock={lowStock.map((p) => ({ ...p, costPrice: toNum(p.costPrice as number), salePrice: toNum(p.salePrice as number) }))} />
    </>
  );
}
