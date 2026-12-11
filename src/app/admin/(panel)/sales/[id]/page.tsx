import { Plus, ReceiptText } from "lucide-react";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { taka, dt, toNum } from "@/lib/format";
import { PrintButton } from "@/components/PrintButton";
import Link from "next/link";
import { type SP, one } from "@/lib/flash";

export default async function Invoice({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const s = await db.sale.findUnique({ where: { id }, include: { items: true, customer: true, cashier: true, order: true } });
  if (!s) notFound();
  return (
    <div className="mx-auto max-w-xl">
      <div className="no-print mb-4 flex gap-2">
        <PrintButton auto={one(sp.print) === "1"} />
        <Link href={`/admin/sales/${s.id}/receipt`} className="btn-ghost"><ReceiptText size={16} /> Thermal receipt</Link>
        <Link href="/admin/pos" className="btn-ghost"><Plus size={16} /> New sale</Link>
        {s.order && <Link href={`/admin/orders/${s.order.id}`} className="btn-ghost">Order {s.order.orderNo}</Link>}
      </div>
      <div className="card p-6 text-sm">
        <div className="text-center">
          <div className="text-2xl font-black"><span className="text-red-600">Moto</span>Pro</div>
          <div className="text-xs text-zinc-600">Motorcycle Parts & Accessories<br />House 25, Road 09, Sector 15, Uttara, Dhaka 1230<br />motoprobd.com</div>
        </div>
        <div className="my-4 flex justify-between border-y border-dashed border-zinc-300 py-2 text-xs">
          <div><div className="font-semibold">Invoice: {s.invoiceNo}</div><div>{dt(s.createdAt)}</div></div>
          <div className="text-right"><div>{s.customerName}</div>{s.customer?.phone && <div>{s.customer.phone}</div>}<div>{s.channel === "ONLINE" ? "Online order" : "Showroom"}</div></div>
        </div>
        <table className="w-full text-xs">
          <thead><tr className="border-b"><th className="py-1 text-left">Item</th><th className="text-right">Qty</th><th className="text-right">Rate</th><th className="text-right">Amount</th></tr></thead>
          <tbody>{s.items.map((i) => (
            <tr key={i.id} className="border-b border-zinc-100"><td className="py-1">{i.name}</td><td className="text-right">{i.qty}</td><td className="text-right">{taka(i.price)}</td><td className="text-right">{taka(toNum(i.price) * i.qty)}</td></tr>
          ))}</tbody>
        </table>
        <div className="ml-auto mt-3 w-56 space-y-1 text-xs">
          <div className="flex justify-between"><span>Subtotal</span><span>{taka(s.subtotal)}</span></div>
          {toNum(s.discount) > 0 && <div className="flex justify-between"><span>Discount</span><span>− {taka(s.discount)}</span></div>}
          {toNum(s.deliveryCharge) > 0 && <div className="flex justify-between"><span>Delivery</span><span>{taka(s.deliveryCharge)}</span></div>}
          <div className="flex justify-between border-t pt-1 text-base font-bold"><span>Total</span><span>{taka(s.total)}</span></div>
          <div className="flex justify-between"><span>Paid by</span><span>{s.paymentMethod}</span></div>
        </div>
        <p className="mt-6 text-center text-xs text-zinc-500">Thank you for shopping at MotoPro! Parts can be exchanged within 7 days with this invoice.{s.cashier ? ` · Served by ${s.cashier.name}` : ""}</p>
      </div>
    </div>
  );
}
