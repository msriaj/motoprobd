import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { dt, toNum } from "@/lib/format";
import { tk } from "@/lib/site";
import { Breadcrumb } from "@/components/shop/bits";
import { OrderStatusPill } from "@/components/shop/bits";
import { type SP, one } from "@/lib/flash";
import { TrackPurchase } from "@/components/shop/Analytics";

export const metadata = { title: "Your order", robots: { index: false } };
export const dynamic = "force-dynamic";

const STEPS = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED"] as const;

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  const o = await db.order.findUnique({ where: { id }, include: { items: { include: { product: { select: { sku: true, brand: true } } } } } });
  if (!o) notFound();
  const pay = one(sp.payment);
  const step = STEPS.indexOf(o.status as (typeof STEPS)[number]);
  return (
    <>
    <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Track order", href: "/track" }, { label: o.orderNo }]} />
    <div className="mx-auto max-w-2xl px-4 pb-10">
      {(one(sp.new) || pay === "success") && (
        <TrackPurchase orderNo={o.orderNo} value={toNum(o.total)} shipping={toNum(o.deliveryCharge)}
          items={o.items.map((i) => ({ id: i.product?.sku ?? i.productId, name: i.name, price: toNum(i.price), qty: i.qty, brand: i.product?.brand }))} />
      )}
      {one(sp.new) && <div className="mb-6 bg-emerald-50 p-4 text-emerald-800 ring-1 ring-emerald-200"><b>Thank you! Your order is placed.</b> We will call {o.phone} to confirm shortly.</div>}
      {pay === "success" && <div className="mb-6 bg-emerald-50 p-4 text-emerald-800 ring-1 ring-emerald-200"><b>Payment successful.</b> Your order is confirmed.</div>}
      {(pay === "failed" || pay === "cancelled") && <div className="mb-6 bg-red-50 p-4 text-red-800 ring-1 ring-red-200"><b>Payment {pay}.</b> Your order is saved but unpaid. Call us to pay by cash on delivery instead.</div>}
      <div className="bg-[#f4f4f4] p-6">
        <div className="flex items-start justify-between">
          <div><h1 className="text-3xl font-light">Order {o.orderNo}</h1><p className="text-sm text-zinc-500">{dt(o.createdAt)}</p></div>
          <div className="space-x-1 text-right"><OrderStatusPill v={o.status} />{(o.status !== "CANCELLED" || o.paymentStatus === "PAID" || o.paymentStatus === "REFUNDED") && <OrderStatusPill v={o.paymentStatus} />}</div>
        </div>
        {o.status === "CANCELLED" && <p className="my-6 rounded bg-white p-3 text-sm"><b>This order was cancelled.</b>{o.cancelReason && <> Reason: {o.cancelReason}</>}</p>}
        {o.status !== "CANCELLED" && (
          <ol className="my-6 grid grid-cols-4 gap-1 text-center text-xs">
            {STEPS.map((s, i) => <li key={s} className={`rounded py-2 ${i <= step ? "bg-red-600 text-white" : "bg-white text-zinc-500"}`}>{s}</li>)}
          </ol>
        )}
        <table className="w-full text-sm"><tbody>
          {o.items.map((i) => <tr key={i.id} className="border-b border-zinc-100"><td className="py-2">{i.name} × {i.qty}</td><td className="text-right">{tk(toNum(i.price) * i.qty)}</td></tr>)}
          <tr><td className="pt-2">Delivery</td><td className="pt-2 text-right">{tk(toNum(o.deliveryCharge))}</td></tr>
          <tr className="text-lg font-bold"><td>Total</td><td className="text-right">{tk(toNum(o.total))}</td></tr>
        </tbody></table>
        <div className="mt-4 text-sm text-zinc-600">
          {o.area === "PICKUP" ? <><b>Pick up at:</b> our Sector 15, Uttara showroom ({o.name})</> : <><b>Deliver to:</b> {o.name}, {o.address}</>}<br />
          <b>Payment:</b> {o.paymentMethod === "COD" ? (o.area === "PICKUP" ? "Pay at the showroom" : "Cash on delivery") : "Online (SSLCommerz)"}
        </div>
        {o.note.startsWith("ON REQUEST") && o.status === "PENDING" && (
          <p className="mt-3 rounded-sm bg-amber-50 px-3 py-2 text-sm text-amber-900">Some parts are on request: we&apos;re sourcing them and will call you to confirm the price and timing.</p>
        )}
      </div>
      <p className="mt-4 text-center text-sm text-zinc-500">Save this page link to track your order, or use <Link className="text-red-600" href="/track">Track order</Link> with your order number and phone.</p>
    </div>
    </>
  );
}
