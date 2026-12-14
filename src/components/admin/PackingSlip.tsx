import { Scissors } from "lucide-react";
import { dt, toNum } from "@/lib/format";
import { SITE } from "@/lib/site";
import type { SiteSettings } from "@/lib/cms";
import type { Prisma } from "@prisma/client";

export type SlipOrder = Prisma.OrderGetPayload<{ include: { items: { include: { product: { select: { sku: true } } } } } }>;

const n = (v: number) => "TK " + Math.round(v).toLocaleString("en-IN");
const AREA: Record<string, string> = { INSIDE_DHAKA: "Inside Dhaka", OUTSIDE_DHAKA: "Outside Dhaka", PICKUP: "Showroom pickup" };

/** One A4 page: packing list (top) + cut-off parcel label with COD amount (bottom). */
export function PackingSlip({ o, site }: { o: SlipOrder; site: SiteSettings }) {
  const total = toNum(o.total);
  const collect = o.paymentStatus === "PAID" ? 0 : total;
  const units = o.items.reduce((a, i) => a + i.qty, 0);
  return (
    <section className="slip-page mx-auto flex min-h-[277mm] w-[190mm] flex-col bg-white p-[8mm] text-[12px] text-black shadow print:min-h-[272mm] print:p-0 print:shadow-none">
      {/* ---------- Packing list ---------- */}
      <header className="flex items-start justify-between border-b-2 border-black pb-3">
        <div>
          {site.logoUrl
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={site.logoUrl} alt={site.name} className="mb-1 h-10 w-auto max-w-[200px] object-contain" />
            : <div className="text-2xl font-black tracking-tight">{site.name}</div>}
          <div className="text-[11px] leading-tight">{site.address}{site.phone ? ` · ${site.phone}` : ""} · {SITE.domain}</div>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold">PACKING SLIP</div>
          <div className="font-mono text-base">{o.orderNo}</div>
          <div className="text-[11px]">Ordered {dt(o.createdAt)}</div>
        </div>
      </header>

      {o.status === "CANCELLED" && <div className="mt-3 border-2 border-black p-2 text-center text-base font-bold">ORDER CANCELLED — DO NOT SHIP</div>}

      <div className="mt-4 grid grid-cols-2 gap-6">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-600">Ship to</div>
          <div className="text-sm font-bold">{o.name}</div>
          <div>{o.phone}</div>
          <div className="whitespace-pre-line">{o.address}</div>
          <div>{AREA[o.area] ?? o.area}</div>
        </div>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-600">Payment</div>
          <div className="text-sm font-bold">{o.paymentMethod === "COD" ? "Cash on delivery" : "Paid online"}{o.paymentStatus === "PAID" ? " — PAID" : ""}</div>
          {o.note && <><div className="mt-2 text-[10px] font-bold uppercase tracking-wider text-zinc-600">Customer note</div><div className="italic">{o.note}</div></>}
        </div>
      </div>

      <table className="mt-5 w-full border-collapse">
        <thead>
          <tr className="border-y-2 border-black text-left text-[11px] uppercase">
            <th className="w-8 py-1.5">✓</th><th>Item</th><th className="w-28">Part code</th><th className="w-12 text-right">Qty</th><th className="w-24 text-right">Price</th><th className="w-24 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {o.items.map((i) => (
            <tr key={i.id} className="border-b border-zinc-400 align-top">
              <td className="py-2"><span className="inline-block h-4 w-4 border-2 border-black" /></td>
              <td className="py-2 pr-2">{i.name}</td>
              <td className="py-2 font-mono text-[11px]">{i.product.sku}</td>
              <td className="py-2 text-right text-sm font-bold">{i.qty}</td>
              <td className="py-2 text-right">{n(toNum(i.price))}</td>
              <td className="py-2 text-right">{n(toNum(i.price) * i.qty)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="ml-auto mt-3 w-64 space-y-1">
        <div className="flex justify-between"><span>Items</span><span>{units} pcs</span></div>
        <div className="flex justify-between"><span>Subtotal</span><span>{n(toNum(o.subtotal))}</span></div>
        <div className="flex justify-between"><span>Delivery</span><span>{n(toNum(o.deliveryCharge))}</span></div>
        <div className="flex justify-between border-t-2 border-black pt-1 text-sm font-bold"><span>Total</span><span>{n(total)}</span></div>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-8 text-[11px]">
        <div className="border-t border-black pt-1">Packed by</div>
        <div className="border-t border-black pt-1">Checked by</div>
      </div>

      {/* ---------- Cut line + parcel label ---------- */}
      <div className="mt-auto pt-8">
        <div className="flex items-center gap-2 text-[10px] text-zinc-600"><Scissors size={14} /><div className="flex-1 border-t-2 border-dashed border-zinc-500" />cut & stick on parcel<div className="w-6 border-t-2 border-dashed border-zinc-500" /></div>
        <div className="mt-3 grid grid-cols-[1fr_62mm] border-2 border-black">
          <div className="p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider">To</div>
            <div className="text-xl font-bold leading-tight">{o.name}</div>
            <div className="text-lg font-bold tracking-wide">{o.phone}</div>
            <div className="mt-1 whitespace-pre-line text-sm leading-snug">{o.address}</div>
            <div className="text-sm">{AREA[o.area] ?? o.area}</div>
            <div className="mt-3 border-t border-black pt-2 text-[11px]">
              <span className="font-bold">From:</span> {site.name}, {site.address}{site.phone ? ` · ${site.phone}` : ""}
            </div>
          </div>
          <div className="flex flex-col border-l-2 border-black">
            <div className="border-b-2 border-black p-3 text-center">
              <div className="text-[10px] font-bold uppercase">Order</div>
              <div className="font-mono text-lg font-bold">{o.orderNo}</div>
              <div className="text-[11px]">{units} pcs</div>
            </div>
            <div className={`flex flex-1 flex-col items-center justify-center p-3 text-center ${collect ? "bg-black text-white print:bg-black" : ""}`} style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}>
              <div className="text-[11px] font-bold uppercase">{collect ? "Collect cash" : "Prepaid"}</div>
              <div className="text-2xl font-black">{collect ? n(collect) : "TK 0"}</div>
              {!collect && <div className="text-[11px]">Do not collect money</div>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
