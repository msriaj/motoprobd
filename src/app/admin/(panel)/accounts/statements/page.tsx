import Link from "next/link";
import { Printer } from "lucide-react";
import { requireUser, MANAGERS } from "@/lib/auth";
import { taka, dhakaMonthStart, parseDhakaDate, toInputDate, dateOnly } from "@/lib/format";
import { ledgerPL, balanceSheet, balances, type Bal } from "@/lib/services/ledger";
import { PageHeader } from "@/components/ui";
import { type SP, one } from "@/lib/flash";

const Row = ({ l, v, b, i, href }: { l: string; v: number; b?: boolean; i?: boolean; href?: string }) => (
  <tr className={b ? "border-t border-zinc-300 font-semibold" : ""}>
    <td className={i ? "pl-8 text-zinc-600" : ""}>{href ? <Link href={href} className="hover:underline">{l}</Link> : l}</td>
    <td className={`text-right ${v < 0 ? "text-red-600" : ""}`}>{v < 0 ? `(${taka(-v)})` : taka(v)}</td>
  </tr>
);
const acc = (a: Bal) => <Row key={a.id} l={a.name} v={a.balance} i href={`/admin/accounts/${a.id}`} />;

export default async function Statements({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  const from = parseDhakaDate(one(sp.from), dhakaMonthStart());
  const toIncl = parseDhakaDate(one(sp.to), parseDhakaDate(toInputDate(new Date()), new Date()));
  const to = new Date(toIncl.getTime() + 86400_000);
  const [pl, bs, tb] = await Promise.all([ledgerPL(from, to), balanceSheet(to), balances(undefined, to)]);
  const tbRows = tb.filter((a) => a.debit || a.credit);
  const tbDr = tbRows.reduce((s, a) => s + Math.max(a.debit - a.credit, 0), 0), tbCr = tbRows.reduce((s, a) => s + Math.max(a.credit - a.debit, 0), 0);
  return (
    <>
      <PageHeader title="Financial statements" sub={`Profit & loss ${dateOnly(from)} – ${dateOnly(toIncl)} · Balance sheet as at ${dateOnly(toIncl)}`} crumbs={[{ label: "Accounts", href: "/admin/accounts" }]} />
      <form className="mb-5 flex flex-wrap items-end gap-2 print:hidden">
        <div><label className="label">From</label><input className="input" type="date" name="from" defaultValue={toInputDate(from)} /></div>
        <div><label className="label">To</label><input className="input" type="date" name="to" defaultValue={toInputDate(toIncl)} /></div>
        <button className="btn-dark">Run</button>
        <button type="button" className="btn-ghost" data-print><Printer size={16} /> Print</button>
      </form>
      <script dangerouslySetInnerHTML={{ __html: "document.querySelector('[data-print]')?.addEventListener('click',()=>print())" }} />

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-2 font-semibold">Profit &amp; loss</h2>
          <table className="tbl"><tbody>
            <Row l="Sales" v={pl.sales} />
            <Row l="Less: returns" v={-pl.returns} i />
            <Row l="Less: discounts" v={-pl.discounts} i />
            <Row l="Net sales" v={pl.netSales} b />
            <Row l="Cost of goods sold" v={-pl.cogs} i />
            {pl.shrink !== 0 && <Row l="Stock loss & damage" v={-pl.shrink} i />}
            <Row l="Gross profit" v={pl.grossProfit} b />
            {pl.delivery !== 0 && <Row l="Delivery charges collected" v={pl.delivery} i />}
            {pl.otherIncome !== 0 && <Row l="Other income / stock gain" v={pl.otherIncome} i />}
            {pl.expenses.map((e) => <Row key={e.id} l={e.name} v={-e.balance} i href={`/admin/accounts/${e.id}`} />)}
            <Row l="Total expenses" v={-pl.totalExpenses} />
            <Row l={pl.netProfit >= 0 ? "Net profit" : "Net loss"} v={pl.netProfit} b />
          </tbody></table>
        </div>

        <div className="card">
          <h2 className="mb-2 flex items-center justify-between font-semibold">Balance sheet <span className={`text-xs font-normal ${bs.balanced ? "text-emerald-700" : "text-red-600"}`}>{bs.balanced ? "Balanced" : "NOT balanced"}</span></h2>
          <table className="tbl"><tbody>
            <tr><td colSpan={2} className="text-xs font-semibold uppercase text-zinc-500">What the business owns</td></tr>
            {bs.assets.map(acc)}
            <Row l="Total assets" v={bs.totalAssets} b />
            <tr><td colSpan={2} className="pt-4 text-xs font-semibold uppercase text-zinc-500">What it owes</td></tr>
            {bs.liabilities.map(acc)}
            <Row l="Total liabilities" v={bs.totalLiabilities} b />
            <tr><td colSpan={2} className="pt-4 text-xs font-semibold uppercase text-zinc-500">Owner&apos;s equity</td></tr>
            {bs.equity.map(acc)}
            <Row l="Profit to date" v={bs.retained} i />
            <Row l="Total equity" v={bs.totalEquity} b />
            <Row l="Liabilities + equity" v={bs.totalLiabilities + bs.totalEquity} b />
          </tbody></table>
        </div>
      </div>

      <div className="card mt-4 overflow-x-auto">
        <h2 className="mb-2 font-semibold">Trial balance <span className="text-xs font-normal text-zinc-500">as at {dateOnly(toIncl)}</span></h2>
        <table className="tbl">
          <thead><tr><th>Code</th><th>Account</th><th className="text-right">Debit</th><th className="text-right">Credit</th></tr></thead>
          <tbody>
            {tbRows.map((a) => { const n = a.debit - a.credit; return (
              <tr key={a.id} className="rowlink"><td className="text-xs text-zinc-500">{a.code}</td><td><Link href={`/admin/accounts/${a.id}`} className="rowlink-main hover:underline">{a.name}</Link></td>
                <td className="text-right">{n > 0 ? taka(n) : ""}</td><td className="text-right">{n < 0 ? taka(-n) : ""}</td></tr>
            ); })}
            <tr className="border-t border-zinc-300 font-semibold"><td /><td>Total</td><td className="text-right">{taka(tbDr)}</td><td className="text-right">{taka(tbCr)}</td></tr>
          </tbody>
        </table>
      </div>
    </>
  );
}
