import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { taka, dt, toNum } from "@/lib/format";
import { nextStatuses } from "@/lib/services/orders";
import { PageHeader, Badge, Flash } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { changeOrderStatus } from "../actions";

import { CircleCheck, Truck, PackageCheck, CircleX, Phone, MapPin, Receipt, Printer, type LucideIcon } from "lucide-react";

const LABEL: Record<string, [string, LucideIcon]> = { CONFIRMED: ["Confirm (deduct stock)", CircleCheck], SHIPPED: ["Mark shipped", Truck], DELIVERED: ["Mark delivered", PackageCheck], CANCELLED: ["Cancel order", CircleX] };

export default async function OrderDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const o = await db.order.findUnique({ where: { id }, include: { items: { include: { product: { select: { stock: true, sku: true } } } }, sale: true } });
  if (!o) notFound();
  const action = changeOrderStatus.bind(null, o.id);
  const unpaidOnline = o.paymentMethod === "SSLCOMMERZ" && o.paymentStatus !== "PAID";
  return (
    <>
      <PageHeader title={`Order ${o.orderNo}`} sub={dt(o.createdAt)} actions={<><Badge v={o.status} /><Badge v={o.paymentStatus} /></>} />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      {unpaidOnline && o.status === "PENDING" && <p className="mb-4 rounded bg-amber-50 px-4 py-2 text-sm text-amber-800 ring-1 ring-amber-200">Online payment not received yet. It will confirm automatically after SSLCommerz payment. Confirm manually only if paid another way.</p>}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2 p-0">
          <table className="tbl"><thead><tr><th>Item</th><th className="text-right">Qty</th><th className="text-right">Price</th><th className="text-right">In stock</th><th className="text-right">Amount</th></tr></thead><tbody>
            {o.items.map((i) => (
              <tr key={i.id}><td>{i.name}<div className="font-mono text-xs text-zinc-500">{i.product.sku}</div></td><td className="text-right">{i.qty}</td><td className="text-right">{taka(i.price)}</td>
                <td className={`text-right ${i.product.stock < i.qty && !o.saleId ? "font-bold text-red-600" : ""}`}>{i.product.stock}</td><td className="text-right">{taka(toNum(i.price) * i.qty)}</td></tr>
            ))}
            <tr><td colSpan={4} className="text-right">Subtotal</td><td className="text-right">{taka(o.subtotal)}</td></tr>
            <tr><td colSpan={4} className="text-right">Delivery</td><td className="text-right">{taka(o.deliveryCharge)}</td></tr>
            <tr><td colSpan={4} className="text-right font-bold">Total</td><td className="text-right font-bold">{taka(o.total)}</td></tr>
          </tbody></table>
        </div>
        <div className="space-y-4">
          <div className="card space-y-1 text-sm">
            <h2 className="font-semibold">Customer</h2>
            <div>{o.name}</div><div className="flex items-center gap-1.5"><Phone size={14} className="text-zinc-400" /><a className="font-medium text-zinc-900 hover:underline" href={`tel:${o.phone}`}>{o.phone}</a></div>{o.email && <div>{o.email}</div>}
            <div className="flex items-start gap-1.5 text-zinc-600"><MapPin size={14} className="mt-0.5 shrink-0 text-zinc-400" />{o.address}</div><div className="text-xs text-zinc-500">{o.area === "INSIDE_DHAKA" ? "Inside Dhaka" : "Outside Dhaka"}</div>
            {o.note && <div className="mt-2 rounded bg-zinc-50 p-2 text-xs">Note: {o.note}</div>}
            <div className="pt-2 text-xs text-zinc-500">Payment: {o.paymentMethod}{o.valId ? ` · val ${o.valId}` : ""}</div>
          </div>
          <div className="card space-y-2">
            <h2 className="font-semibold">Update status</h2>
            {nextStatuses(o.status).map((s) => (
              <form key={s} action={action}><input type="hidden" name="to" value={s} />
                <button className={`${s === "CANCELLED" ? "btn-danger" : "btn"} w-full`}>{(() => { const [l, I] = LABEL[s]; return <><I size={16} /> {l}</>; })()}</button></form>
            ))}
            {!nextStatuses(o.status).length && <p className="text-sm text-zinc-500">This order is closed.</p>}
            <Link className="btn-ghost w-full" href={`/admin/orders/${o.id}/slip?print=1`}><Printer size={16} /> Print packing slip</Link>
            {o.sale && <Link className="btn-ghost w-full" href={`/admin/sales/${o.sale.id}`}><Receipt size={16} /> Invoice {o.sale.invoiceNo}</Link>}
          </div>
        </div>
      </div>
    </>
  );
}
