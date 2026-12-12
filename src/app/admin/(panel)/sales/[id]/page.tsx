import { Plus, ReceiptText, Undo2 } from "lucide-react";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { taka, dt, toNum } from "@/lib/format";
import { PrintButton } from "@/components/PrintButton";
import Link from "next/link";
import { type SP, one } from "@/lib/flash";
import { getSite } from "@/lib/cms";
import { Logo } from "@/components/shop/Logo";
import { SITE } from "@/lib/site";

export default async function Invoice({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const site = await getSite();
  const s = await db.sale.findUnique({ where: { id }, include: { items: true, customer: true, cashier: true, order: true, returnOf: true, returns: true } });
  if (!s) notFound();
  const isReturn = s.kind === "RETURN";
  const METHOD: Record<string, string> = { CASH: "Cash", CARD: "Card", BKASH: "bKash", NAGAD: "Nagad", BANK: "Bank", COD: "Cash on delivery", SSLCOMMERZ: "Online", CREDIT: isReturn ? "Taken off dealer's due" : "On account (due)" };
  const due = toNum(s.dueAmount);
  return (
    <div className="mx-auto max-w-xl">
      <div className="no-print mb-4 flex gap-2">
        <PrintButton auto={one(sp.print) === "1"} />
        <Link href={`/admin/sales/${s.id}/receipt`} className="btn-ghost"><ReceiptText size={16} /> Thermal receipt</Link>
        {!isReturn && <Link href={`/admin/sales/${s.id}/return`} className="btn-ghost"><Undo2 size={16} /> Return items</Link>}
        {s.returnOf && <Link href={`/admin/sales/${s.returnOf.id}`} className="btn-ghost">Original {s.returnOf.invoiceNo}</Link>}
        {s.returns.map((r) => <Link key={r.id} href={`/admin/sales/${r.id}`} className="btn-ghost text-rose-700">Credit note {r.invoiceNo}</Link>)}
        <Link href="/admin/pos" className="btn-ghost"><Plus size={16} /> New sale</Link>
        {s.order && <Link href={`/admin/orders/${s.order.id}`} className="btn-ghost">Order {s.order.orderNo}</Link>}
      </div>
      <div className="card p-6 text-sm">
        <div className="text-center">
          {site.logoUrl
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={site.logoUrl} alt={site.name} className="mb-1 h-10 w-auto max-w-[200px] object-contain" />
            : <div className="text-2xl font-black"><Logo name={site.name} /></div>}
          <div className="text-xs text-zinc-600">Motorcycle Parts & Accessories<br />{site.address}{site.phone ? <><br />{site.phone}</> : null}<br />{SITE.domain}</div>
        </div>
        <div className="my-4 flex justify-between border-y border-dashed border-zinc-300 py-2 text-xs">
          <div><div className="font-semibold">{isReturn ? "CREDIT NOTE" : "Invoice"}: {s.invoiceNo}</div>{s.returnOf && <div>Against invoice {s.returnOf.invoiceNo}</div>}<div>{dt(s.createdAt)}</div>{s.reason && <div className="text-zinc-500">{isReturn ? "Reason" : "Discount reason"}: {s.reason}</div>}</div>
          <div className="max-w-[55%] text-right"><div>{s.customerName}</div>{s.customer?.phone && <div>{s.customer.phone}</div>}{(s.order?.address || s.customer?.address) && <div className="text-zinc-600">{s.order?.address || s.customer?.address}</div>}<div>{s.channel === "ONLINE" ? "Online order" : s.tierName ? `Wholesale · ${s.tierName}` : "Showroom"}</div>{s.customer?.isDealer && <Link href={`/admin/dealers/${s.customer.id}`} className="no-print text-zinc-500 underline">Dealer account</Link>}</div>
        </div>
        <table className="w-full text-xs">
          <thead><tr className="border-b"><th className="py-1 text-left">Item</th><th className="text-right">Qty</th><th className="text-right">Rate</th><th className="text-right">Amount</th></tr></thead>
          <tbody>{s.items.map((i) => (
            <tr key={i.id} className="border-b border-zinc-100"><td className="py-1">{i.name}</td><td className="text-right">{Math.abs(i.qty)}</td><td className="text-right">{taka(i.price)}</td><td className="text-right">{taka(Math.abs(toNum(i.price) * i.qty))}</td></tr>
          ))}</tbody>
        </table>
        <div className="ml-auto mt-3 w-56 space-y-1 text-xs">
          <div className="flex justify-between"><span>Subtotal</span><span>{taka(Math.abs(toNum(s.subtotal)))}</span></div>
          {toNum(s.discount) !== 0 && <div className="flex justify-between"><span>{isReturn ? "Less discount share" : "Discount"}</span><span>− {taka(Math.abs(toNum(s.discount)))}</span></div>}
          {toNum(s.deliveryCharge) !== 0 && <div className="flex justify-between"><span>Delivery</span><span>{taka(Math.abs(toNum(s.deliveryCharge)))}</span></div>}
          <div className="flex justify-between border-t pt-1 text-base font-bold"><span>{isReturn ? "Refund" : "Total"}</span><span>{taka(Math.abs(toNum(s.total)))}</span></div>
          <div className="flex justify-between"><span>{isReturn ? "Refunded by" : "Paid by"}</span><span>{METHOD[s.paymentMethod] ?? s.paymentMethod}</span></div>
          {!isReturn && due > 0 && <><div className="flex justify-between"><span>Paid now</span><span>{taka(toNum(s.total) - due)}</span></div><div className="flex justify-between font-semibold"><span>Due on this invoice</span><span>{taka(due)}</span></div></>}
          {s.customer?.isDealer && <div className="flex justify-between border-t pt-1"><span>Dealer&apos;s total due now</span><span>{taka(s.customer.balanceDue)}</span></div>}
        </div>
        <p className="mt-6 text-center text-xs text-zinc-500">Thank you for shopping at {site.name}! Parts can be exchanged within 7 days with this invoice.{s.cashier ? ` · Served by ${s.cashier.name}` : ""}</p>
      </div>
    </div>
  );
}
