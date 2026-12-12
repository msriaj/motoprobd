import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Undo2, ArrowLeft } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { taka, dt, toNum } from "@/lib/format";
import { PageHeader, Flash } from "@/components/ui";
import { type SP, one, back, errMsg } from "@/lib/flash";
import { returnable, createReturn, RETURN_DAYS, REFUND_METHODS } from "@/lib/services/returns";

export const metadata = { title: "Return items" };
const DAY = 86400_000;
const tooOld = (d: Date) => Date.now() - d.getTime() > RETURN_DAYS * DAY;

async function saveReturn(saleId: string, fd: FormData) {
  "use server";
  const user = await requireUser();
  let creditId = "", err = "";
  try {
    const sale = await db.sale.findUniqueOrThrow({ where: { id: saleId } });
    if (tooOld(sale.createdAt) && !MANAGERS.includes(user.role)) throw new Error(`This invoice is older than ${RETURN_DAYS} days. Ask a manager to accept the return.`);
    const keys = fd.getAll("key").map(String);
    const credit = await db.$transaction((tx) => createReturn(tx, saleId, {
      lines: keys.map((k, i) => ({ key: k, qty: Number(fd.getAll("qty")[i]) || 0 })),
      refundMethod: String(fd.get("refundMethod")) as "CASH",
      reason: String(fd.get("reason") ?? ""),
      includeDelivery: fd.get("includeDelivery") === "on",
    }, user.id));
    creditId = credit.id;
  } catch (e) { err = errMsg(e); }
  if (err) back(`/admin/sales/${saleId}/return`, { err });
  redirect(`/admin/sales/${creditId}/receipt?print=1`);
}

export default async function ReturnPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const user = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const exists = await db.sale.findUnique({ where: { id }, select: { kind: true } });
  if (!exists || exists.kind !== "SALE") notFound();
  const { sale, lines } = await returnable(db, id);
  const old = tooOld(sale.createdAt);
  const blocked = old && !MANAGERS.includes(user.role);
  const anyLeft = lines.some((l) => l.left > 0);
  const dealer = sale.customerId ? await db.customer.findUnique({ where: { id: sale.customerId }, select: { isDealer: true } }) : null;
  const isDealer = !!dealer?.isDealer;
  const defMethod = isDealer && toNum(sale.dueAmount) > 0 ? "CREDIT" : REFUND_METHODS.includes(sale.paymentMethod as never) ? sale.paymentMethod : "CASH";
  const action = saveReturn.bind(null, id);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={`Return items · ${sale.invoiceNo}`} sub={`${sale.customerName} · sold ${dt(sale.createdAt)} · ${taka(sale.total)}`}
        actions={<Link href={`/admin/sales/${id}`} className="btn-ghost"><ArrowLeft size={16} /> Invoice</Link>} />
      <Flash err={one(sp.err)} />
      {old && <p className="mb-4 rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-800 ring-1 ring-amber-200">Sold more than {RETURN_DAYS} days ago (outside the exchange policy).{blocked ? " Only a manager can accept this return." : " You can still accept it as a manager."}</p>}
      {!anyLeft ? <p className="card text-sm text-zinc-500">Everything on this invoice has already been returned.</p> : (
        <form action={action} className="space-y-4">
          <div className="card overflow-x-auto p-0">
            <table className="tbl"><thead><tr><th>Item</th><th className="text-right">Sold</th><th className="text-right">Can return</th><th className="text-right">Price</th><th className="w-28 text-right">Return qty</th></tr></thead><tbody>
              {lines.map((l) => (
                <tr key={l.key}><td>{l.name}</td><td className="text-right">{l.qty}</td><td className="text-right">{l.left}</td><td className="text-right">{taka(l.price)}</td>
                  <td className="text-right"><input type="hidden" name="key" value={l.key} />
                    <input className="input w-20 py-1 text-right" name="qty" type="number" min={0} max={l.left} defaultValue={0} readOnly={!l.left || blocked} /></td></tr>
              ))}
            </tbody></table>
          </div>
          <div className="card grid gap-3 sm:grid-cols-2">
            <div><label className="label">Reason</label><input className="input" name="reason" required minLength={3} maxLength={200} placeholder="e.g. wrong size, doesn't fit Pulsar 150, faulty" /></div>
            <div><label className="label">Refund by</label>
              <select className="input" name="refundMethod" defaultValue={defMethod}>
                {isDealer && <option value="CREDIT">Take off dealer&apos;s due</option>}
                {REFUND_METHODS.map((m) => <option key={m} value={m}>{m === "BKASH" ? "bKash" : m === "NAGAD" ? "Nagad" : m.charAt(0) + m.slice(1).toLowerCase()}</option>)}
              </select></div>
            {toNum(sale.deliveryCharge) > 0 && <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="includeDelivery" /> Also refund the delivery charge ({taka(sale.deliveryCharge)})</label>}
            <p className="text-xs text-zinc-500 sm:col-span-2">
              Items go back into stock and a credit note (RET-…) is printed. The refund is the price paid{toNum(sale.discount) > 0 ? ", minus each item's share of the invoice discount" : ""}.
              For an <b>exchange</b>, return the old part here, then sell the new one in POS.
            </p>
          </div>
          <button className="btn w-full py-3" disabled={blocked}><Undo2 size={18} /> Save return & print credit note</button>
        </form>
      )}
    </div>
  );
}
