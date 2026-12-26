import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { taka, dt, toNum } from "@/lib/format";
import { AREA_LABEL, nextStatuses, needsManager } from "@/lib/services/orders";
import { REFUND_METHODS } from "@/lib/services/returns";
import { PageHeader, Badge, Flash } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { changeOrderStatus } from "../actions";
import { CANCEL_REASONS, OTHER_REASON } from "@/lib/cancel-reasons";
import { getMail } from "@/lib/mail";

import { CircleCheck, Truck, PackageCheck, CircleX, Phone, MapPin, Receipt, Printer, Undo2, type LucideIcon } from "lucide-react";

const LABEL: Record<string, [string, LucideIcon]> = { CONFIRMED: ["Confirm (deduct stock)", CircleCheck], SHIPPED: ["Mark shipped", Truck], DELIVERED: ["Mark delivered", PackageCheck], CANCELLED: ["Cancel order", CircleX], RETURNED: ["Parcel came back", Undo2] };

export default async function OrderDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const user = await requireUser();
  const isMgr = MANAGERS.includes(user.role);
  const { id } = await params;
  const sp = await searchParams;
  const o = await db.order.findUnique({ where: { id }, include: { items: { include: { product: { select: { stock: true, sku: true } } } }, sale: { include: { returns: true } } } });
  if (!o) notFound();
  const action = changeOrderStatus.bind(null, o.id);
  const mail = nextStatuses(o.status).includes("CANCELLED") ? await getMail() : null;
  const mailOn = !!mail?.enabled && mail.onCancelled;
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
            <div className="flex items-start gap-1.5 text-zinc-600"><MapPin size={14} className="mt-0.5 shrink-0 text-zinc-400" />{o.address}</div><div className="text-xs text-zinc-500">{AREA_LABEL[o.area] ?? o.area}</div>
            {o.note && <div className="mt-2 rounded bg-zinc-50 p-2 text-xs">Note: {o.note}</div>}
            <div className="pt-2 text-xs text-zinc-500">Payment: {o.paymentMethod}{o.valId ? ` · val ${o.valId}` : ""}</div>
          </div>
          <div className="card space-y-2">
            <h2 className="font-semibold">Update status</h2>
            {nextStatuses(o.status).filter((s) => s !== "CANCELLED" && s !== "RETURNED").map((s) => (
              <form key={s} action={action}><input type="hidden" name="to" value={s} />
                <button className="btn w-full">{(() => { const [l, I] = LABEL[s]; return <><I size={16} /> {l}</>; })()}</button></form>
            ))}
            {nextStatuses(o.status).filter((s) => s === "CANCELLED" || s === "RETURNED").map((s) => {
              const paid = o.paymentStatus === "PAID";
              if (needsManager(o.status, s, paid) && !isMgr) return <p key={s} className="text-xs text-zinc-500">Ask a manager to {s === "RETURNED" ? "book a returned parcel" : "cancel this order"}.</p>;
              const [l, I] = LABEL[s];
              return (
                <details key={s} className="rounded-lg border border-zinc-200 p-3 text-sm">
                  <summary className="cursor-pointer font-medium text-red-700">{l}…</summary>
                  <form action={action} className="mt-3 space-y-2">
                    <input type="hidden" name="to" value={s} />
                    <p className="text-xs text-zinc-500">{o.saleId
                      ? "Stock goes back and a credit note reverses the invoice on today's date. The invoice itself is kept."
                      : "Nothing was booked yet, so no stock or invoice changes."}</p>
                    {s === "RETURNED" ? <input className="input" name="reason" placeholder="Why (e.g. customer refused, wrong address)" maxLength={200} /> : <>
                      <div><label className="label" htmlFor="reasonPick">Reason</label>
                        <select id="reasonPick" className="input" name="reasonPick" required defaultValue="">
                          <option value="" disabled>Choose a reason</option>
                          {CANCEL_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                          <option value={OTHER_REASON}>Other (write it below)</option>
                        </select></div>
                      <textarea className="input h-auto py-2" name="reason" rows={2} aria-label="Details" placeholder="Details (optional)" maxLength={200} />
                      <p className="text-xs text-zinc-500">The customer can read the reason and details on their order page.</p>
                      {!o.email ? <p className="text-xs text-amber-700">No email on this order. Call {o.phone} to tell the customer.</p>
                        : !mailOn ? <p className="text-xs text-amber-700">Cancel emails are off, so call {o.phone}. Turn them on in Settings → Email.</p>
                        : <label className="flex items-start gap-2"><input type="checkbox" name="notify" defaultChecked className="mt-0.5 h-4 w-4 accent-red-600" /><span className="min-w-0 break-words">Email the reason to {o.email}</span></label>}
                    </>}
                    {paid && (
                      <div><label className="label">Customer paid {taka(o.total)} — refunded by</label>
                        <select className="input" name="refundMethod" required defaultValue="">
                          <option value="" disabled>Choose refund method</option>
                          {REFUND_METHODS.map((m) => <option key={m} value={m}>{m === "BKASH" ? "bKash" : m === "NAGAD" ? "Nagad" : m.charAt(0) + m.slice(1).toLowerCase()}</option>)}
                        </select></div>
                    )}
                    {s === "RETURNED" && <div><label className="label">Courier charge lost (৳, optional)</label><input className="input" name="courierLoss" type="number" min={0} step="1" placeholder="0" /></div>}
                    <button className="btn-danger w-full"><I size={16} /> Confirm: {l.toLowerCase()}</button>
                  </form>
                </details>
              );
            })}
            {o.cancelReason && <p className="rounded bg-zinc-50 p-2 text-sm"><span className="text-zinc-500">Cancelled because:</span> {o.cancelReason}</p>}
            {!nextStatuses(o.status).length && <p className="text-sm text-zinc-500">This order is closed.</p>}
            <Link className="btn-ghost w-full" href={`/admin/orders/${o.id}/slip?print=1`}><Printer size={16} /> Print packing slip</Link>
            {o.sale && <Link className="btn-ghost w-full" href={`/admin/sales/${o.sale.id}`}><Receipt size={16} /> Invoice {o.sale.invoiceNo}</Link>}
            {o.sale?.returns.map((r) => <Link key={r.id} className="btn-ghost w-full" href={`/admin/sales/${r.id}`}><Undo2 size={16} /> Credit note {r.invoiceNo}</Link>)}
            {o.refundedAt && <p className="rounded bg-zinc-50 p-2 text-xs text-zinc-600">Refunded {taka(o.refundAmount ?? 0)} by {o.refundMethod} on {dt(o.refundedAt)}</p>}
          </div>
        </div>
      </div>
    </>
  );
}
