import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { taka, dt, toNum, dateOnly } from "@/lib/format";
import { PageHeader, Badge, Flash } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { PackageCheck, Ban, ArrowRight } from "lucide-react";
import { receive, cancel } from "../actions";

export default async function PurchaseDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireUser(MANAGERS);
  const { id } = await params;
  const sp = await searchParams;
  const p = await db.purchase.findUnique({ where: { id }, include: { supplier: true, items: { include: { product: true } } } });
  if (!p) notFound();
  const adjusted = toNum(p.discount) > 0 || toNum(p.extraCost) > 0;
  const cols = adjusted ? 4 : 3;
  const itemsTotal = p.items.reduce((s, i) => s + toNum(i.unitCost) * i.qty, 0);
  return (
    <>
      <PageHeader title={`Purchase ${p.purchaseNo}`} crumbs={[{ label: "Purchases", href: "/admin/purchases" }]}
        sub={`${p.supplier.name}${p.supplierRef ? ` · invoice ${p.supplierRef}` : ""}${p.invoiceDate ? ` of ${dateOnly(p.invoiceDate)}` : ""} · entered ${dt(p.createdAt)}${p.receivedAt ? ` · received ${dt(p.receivedAt)}` : ""}`} actions={<Badge v={p.status} />} />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <div className="card p-0"><table className="tbl"><thead><tr><th>Product</th><th className="text-right">Qty</th><th className="text-right">Unit cost</th>{adjusted && <th className="text-right">Real cost / piece</th>}<th className="text-right">Amount</th></tr></thead><tbody>
        {p.items.map((i) => <tr key={i.id}><td><Link className="hover:underline" href={`/admin/products/${i.productId}`}>{i.product.name}</Link><div className="font-mono text-xs text-zinc-500">{i.product.sku}</div></td><td className="text-right">{i.qty}</td><td className="text-right">{taka(i.unitCost)}</td>{adjusted && <td className="text-right text-zinc-600">{i.landedCost ? taka(i.landedCost) : "on receive"}</td>}<td className="text-right">{taka(toNum(i.unitCost) * i.qty)}</td></tr>)}
        {adjusted && <tr><td colSpan={cols} className="text-right text-zinc-600">Items</td><td className="text-right">{taka(itemsTotal)}</td></tr>}
        {toNum(p.discount) > 0 && <tr><td colSpan={cols} className="text-right text-zinc-600">Supplier discount</td><td className="text-right">− {taka(p.discount)}</td></tr>}
        {toNum(p.extraCost) > 0 && <tr><td colSpan={cols} className="text-right text-zinc-600">Transport / other cost</td><td className="text-right">{taka(p.extraCost)}</td></tr>}
        <tr><td colSpan={cols} className="text-right font-bold">Total</td><td className="text-right font-bold">{taka(p.total)}</td></tr>
      </tbody></table></div>
      {p.note && <p className="mt-3 text-sm text-zinc-600">Note: {p.note}</p>}
      {p.status === "ORDERED" && (
        <div className="mt-4 flex gap-2">
          <form action={receive.bind(null, p.id)}><button className="btn"><PackageCheck size={16} /> Receive goods (add to stock)</button></form>
          <form action={cancel.bind(null, p.id)}><button className="btn-danger"><Ban size={16} /> Cancel purchase</button></form>
        </div>
      )}
      <Link href={`/admin/suppliers/${p.supplierId}`} className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-zinc-700 hover:text-zinc-900">Supplier account & payments <ArrowRight size={14} className="inline" /></Link>
    </>
  );
}
