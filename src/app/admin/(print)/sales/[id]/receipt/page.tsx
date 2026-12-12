import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { dt, toNum } from "@/lib/format";
import { SITE } from "@/lib/site";
import { getSite } from "@/lib/cms";
import { type SP, one } from "@/lib/flash";
import { PrintToolbar } from "@/components/PrintToolbar";

export const metadata = { title: "Receipt" };

// Credit notes store negative amounts; on paper they read as positive under a "REFUND" heading.
const n = (v: number) => Math.round(Math.abs(v)).toLocaleString("en-IN");
const METHOD: Record<string, string> = { CASH: "Cash", CARD: "Card", BKASH: "bKash", NAGAD: "Nagad", BANK: "Bank", COD: "Cash on delivery", SSLCOMMERZ: "Online", CREDIT: "On account (due)" };

/**
 * Thermal receipt for 80 mm roll printers (72 mm printable). Add ?w=58 for 58 mm printers (48 mm printable).
 * ?paid=1000 shows cash received and change (passed by the POS). ?print=1 opens the print dialog.
 */
export default async function Receipt({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  await requireUser(); // pages must check on their own: a layout check can be skipped on client navigations
  const sp = await searchParams;
  const site = await getSite();
  const s = await db.sale.findUnique({ where: { id }, include: { items: true, customer: true, cashier: true, order: true, returnOf: true } });
  if (!s) notFound();
  const narrow = one(sp.w) === "58";
  const width = narrow ? "48mm" : "72mm";
  const total = toNum(s.total);
  const paid = Number(one(sp.paid)) || 0;
  const qtyCount = s.items.reduce((a, i) => a + Math.abs(i.qty), 0);
  const Row = ({ l, r, b }: { l: string; r: string; b?: boolean }) => (
    <div className={`flex justify-between gap-2 ${b ? "font-bold" : ""}`}><span>{l}</span><span className="tabular-nums">{r}</span></div>
  );
  const rule = <div className="my-1.5 border-t border-dashed border-black" />;

  return (
    <>
      <style>{`@page { size: ${narrow ? "58mm" : "80mm"} auto; margin: 0; } @media print { html, body { width: ${narrow ? "58mm" : "80mm"}; } }`}</style>
      <PrintToolbar label="Print receipt" auto={one(sp.print) === "1"} back={{ href: "/admin/pos", label: "New sale" }}
        links={[
          { href: `/admin/sales/${s.id}`, label: "A4 invoice" },
          { href: `/admin/sales/${s.id}/receipt?${new URLSearchParams({ ...(narrow ? {} : { w: "58" }), ...(paid ? { paid: String(paid) } : {}) })}`, label: narrow ? "80 mm paper" : "58 mm paper" },
        ]} />
      <div style={{ width }} className="mx-auto bg-white p-[3mm] font-mono text-[11px] leading-snug text-black shadow print:p-[2mm] print:shadow-none">
        <div className="text-center">
          <div className="text-[18px] font-black tracking-tight">{site.name}</div>
          <div>Motorcycle Parts & Accessories</div>
          <div>{site.address}</div>
          {site.phone && <div>Tel: {site.phone}</div>}
          <div>{SITE.domain}</div>
        </div>
        {rule}
        <div className="text-center font-bold">{s.kind === "RETURN" ? "CREDIT NOTE / RETURN" : s.channel === "ONLINE" ? "ONLINE ORDER RECEIPT" : "SALES RECEIPT"}</div>
        <Row l="Invoice" r={s.invoiceNo} />
        {s.order && <Row l="Order" r={s.order.orderNo} />}
        {s.returnOf && <Row l="Against" r={s.returnOf.invoiceNo} />}
        <Row l="Date" r={dt(s.createdAt)} />
        <Row l="Customer" r={s.customerName} />
        {s.customer?.phone && <Row l="Phone" r={s.customer.phone} />}
        {(s.order?.address || s.customer?.address) && <div className="break-words">Address: {s.order?.address || s.customer?.address}</div>}
        {s.cashier && <Row l="Cashier" r={s.cashier.name} />}
        {s.tierName && <Row l="Price" r={`Dealer · ${s.tierName}`} />}
        {rule}
        {s.items.map((i) => {
          const price = toNum(i.price);
          return (
            <div key={i.id} className="mb-1">
              <div className="break-words">{i.name}</div>
              <Row l={`  ${Math.abs(i.qty)} x ${n(price)}`} r={n(price * i.qty)} />
            </div>
          );
        })}
        {rule}
        <Row l={`Subtotal (${qtyCount} item${qtyCount > 1 ? "s" : ""})`} r={n(toNum(s.subtotal))} />
        {toNum(s.discount) !== 0 && <Row l={s.kind === "RETURN" ? "Less discount share" : "Discount"} r={`-${n(toNum(s.discount))}`} />}
        {toNum(s.deliveryCharge) !== 0 && <Row l="Delivery" r={n(toNum(s.deliveryCharge))} />}
        <div className="my-1 border-t border-black" />
        <div className="flex justify-between text-[15px] font-black"><span>{s.kind === "RETURN" ? "REFUND TK" : "TOTAL TK"}</span><span className="tabular-nums">{n(total)}</span></div>
        <div className="mb-1 border-t border-black" />
        <Row l={s.kind === "RETURN" ? "Refunded by" : "Paid by"} r={METHOD[s.paymentMethod] ?? s.paymentMethod} />
        {s.kind === "SALE" && toNum(s.dueAmount) > 0 && <><Row l="Paid now" r={n(total - toNum(s.dueAmount))} /><Row l="Due on this invoice" r={n(toNum(s.dueAmount))} b /></>}
        {s.customer?.isDealer && <Row l="Your total due now" r={n(toNum(s.customer.balanceDue))} />}
        {s.kind === "RETURN" && s.reason && <div className="break-words">Reason: {s.reason}</div>}
        {paid > 0 && s.paymentMethod === "CASH" && <><Row l="Cash received" r={n(paid)} /><Row l="Change" r={n(Math.max(paid - total, 0))} b /></>}
        {rule}
        <div className="text-center">
          <div className="font-bold">Thank you for riding with {site.name}!</div>
          <div>Exchange within 7 days with this receipt.</div>
          <div>Electrical parts: exchange only if faulty.</div>
          <div className="mt-1 tracking-[0.2em]">* {s.invoiceNo} *</div>
        </div>
      </div>
    </>
  );
}
