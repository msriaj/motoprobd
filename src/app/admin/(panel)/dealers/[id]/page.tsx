import Link from "next/link";
import { notFound } from "next/navigation";
import { Printer, ScanBarcode } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { taka, dateOnly, toNum, parseDhakaDate, toInputDate } from "@/lib/format";
import { PageHeader, Flash, Stat } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { dealerStatement } from "@/lib/services/dealers";
import { updateDealerAction, removeDealerAction, receivePaymentAction } from "../actions";
import { DealerFields } from "../DealerFields";
import { PayForm } from "./PayForm";

export const metadata = { title: "Dealer" };
const DAY = 86400_000;

export default async function DealerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const user = await requireUser();
  const isMgr = MANAGERS.includes(user.role);
  const { id } = await params;
  const sp = await searchParams;
  const exists = await db.customer.findUnique({ where: { id }, select: { isDealer: true } });
  if (!exists?.isDealer) notFound();
  const fromStr = one(sp.from), toStr = one(sp.to);
  const from = fromStr ? parseDhakaDate(fromStr, new Date(0)) : undefined;
  const to = toStr ? new Date(parseDhakaDate(toStr, new Date()).getTime() + DAY) : undefined;
  const [st, tiers, accounts] = await Promise.all([
    dealerStatement(id, from, to),
    db.dealerTier.findMany({ orderBy: { discountPct: "asc" } }),
    db.account.findMany({ where: { isMoney: true, active: true, system: { notIn: ["COD_REC", "SSL_CLEAR"] } }, orderBy: { code: "asc" } }),
  ]);
  const c = st.customer;
  const due = toNum(c.balanceDue), limit = toNum(c.creditLimit);
  const printQs = new URLSearchParams({ ...(fromStr ? { from: fromStr } : {}), ...(toStr ? { to: toStr } : {}) }).toString();

  return (
    <>
      <PageHeader title={c.shopName || c.name} sub={`${c.shopName ? `${c.name} · ` : ""}${c.phone}${c.address ? ` · ${c.address}` : ""}`}
        crumbs={[{ label: "Dealers", href: "/admin/dealers" }]}
        actions={<><Link className="btn-ghost" href={`/admin/dealers/${id}/statement${printQs ? `?${printQs}` : ""}`}><Printer size={16} /> Print statement</Link><Link className="btn" href={`/admin/pos?dealer=${id}`}><ScanBarcode size={16} /> Wholesale sale</Link></>} />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={due < 0 ? "Advance paid" : "Owes now"} value={taka(Math.abs(due))} tone={due > limit && due > 0 ? "bad" : due < 0 ? "good" : undefined} />
        <Stat label="Credit limit" value={limit ? taka(limit) : "No credit"} />
        <Stat label="Can still take on credit" value={limit ? taka(Math.max(limit - due, 0)) : "—"} tone={limit && due > limit ? "bad" : undefined} hint={limit && due > limit ? `${taka(due - limit)} over the limit` : undefined} />
        <Stat label="Price tier" value={c.tier?.name ?? "None"} hint={c.tier ? `${toNum(c.tier.discountPct)}% off the retail profit` : "Set a tier below"} />
      </div>
      {c.note && <p className="mb-4 rounded-lg bg-zinc-50 px-4 py-2 text-sm text-zinc-700 ring-1 ring-zinc-200">Note: {c.note}</p>}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4">
          <PayForm action={receivePaymentAction.bind(null, id)} due={due} accounts={accounts.map((a) => ({ id: a.id, name: a.name }))} />
          {isMgr && (
            <details className="card" open={!c.tier}>
              <summary className="card-title cursor-pointer">Dealer settings</summary>
              <form action={updateDealerAction.bind(null, id)} className="mt-3 space-y-3">
                <DealerFields tiers={tiers} d={c} />
                <p className="text-xs text-zinc-500">Changing the opening due posts only the difference to the books.</p>
                <button className="btn-dark w-full">Save</button>
              </form>
              {Math.abs(due) < 0.005 && <form action={removeDealerAction.bind(null, id)} className="mt-3"><button className="btn-ghost w-full text-red-600">Stop being a dealer</button></form>}
            </details>
          )}
        </div>

        <div className="lg:col-span-2">
          <div className="card p-0">
            <div className="flex flex-wrap items-end justify-between gap-2 p-4 pb-2">
              <h2 className="card-title">Statement</h2>
              <form className="flex flex-wrap items-end gap-2 text-xs">
                <label>From<input className="input py-1" type="date" name="from" defaultValue={fromStr} /></label>
                <label>To<input className="input py-1" type="date" name="to" defaultValue={toStr || (fromStr ? toInputDate(new Date()) : "")} /></label>
                <button className="btn-dark py-1.5">Show</button>
                {(fromStr || toStr) && <Link href={`/admin/dealers/${id}`} className="btn-ghost py-1.5">All</Link>}
              </form>
            </div>
            <div className="overflow-x-auto">
              <table className="tbl"><thead><tr><th>Date</th><th>What</th><th className="text-right">Bought</th><th className="text-right">Paid</th><th className="text-right">Balance</th></tr></thead><tbody>
                {from && <tr className="bg-zinc-50"><td colSpan={4} className="text-xs text-zinc-500">Balance before {fromStr}</td><td className="text-right font-medium">{taka(st.opening)}</td></tr>}
                {[...st.rows].reverse().map((r, i) => (
                  <tr key={i}>
                    <td className="whitespace-nowrap text-xs">{dateOnly(r.date)}</td>
                    <td>{r.href ? <Link href={r.href} className="font-medium text-zinc-900 underline-offset-2 hover:underline">{r.ref}</Link> : <span className="font-medium">{r.ref}</span>}<div className="text-xs text-zinc-500">{r.detail}</div></td>
                    <td className="text-right">{r.debit ? taka(r.debit) : ""}</td>
                    <td className="text-right text-emerald-700">{r.credit ? taka(r.credit) : ""}</td>
                    <td className="text-right font-semibold">{taka(r.balance)}</td>
                  </tr>
                ))}
                {!st.rows.length && <tr><td colSpan={5} className="text-zinc-500">Nothing in this period.</td></tr>}
              </tbody></table>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
