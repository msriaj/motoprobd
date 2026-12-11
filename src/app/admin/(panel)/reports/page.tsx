import { requireUser, MANAGERS } from "@/lib/auth";
import { profitAndLoss, dailySales, topProducts, stockValuation } from "@/lib/services/reports";
import { db } from "@/lib/db";
import { taka, dhakaMonthStart, parseDhakaDate, toInputDate, dateOnly } from "@/lib/format";
import { PageHeader, Stat } from "@/components/ui";
import { type SP, one } from "@/lib/flash";

export default async function Reports({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  const from = parseDhakaDate(one(sp.from), dhakaMonthStart());
  const toIncl = parseDhakaDate(one(sp.to), parseDhakaDate(toInputDate(new Date()), new Date()));
  const to = new Date(toIncl.getTime() + 86400_000);
  const [pl, daily, top, val, dues] = await Promise.all([
    profitAndLoss(from, to), dailySales(from, to), topProducts(from, to, 10), stockValuation(),
    db.supplier.findMany({ where: { balanceDue: { gt: 0 } }, orderBy: { balanceDue: "desc" } }),
  ]);
  const max = Math.max(1, ...daily.map((d) => d.total));
  return (
    <>
      <PageHeader title="Reports" sub={`${dateOnly(from)} – ${dateOnly(toIncl)}`} />
      <form className="mb-5 flex flex-wrap items-end gap-2">
        <div><label className="label">From</label><input className="input" type="date" name="from" defaultValue={toInputDate(from)} /></div>
        <div><label className="label">To</label><input className="input" type="date" name="to" defaultValue={toInputDate(toIncl)} /></div>
        <button className="btn-dark">Run report</button>
      </form>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Net sales" value={taka(pl.netSales)} hint={`${pl.invoices} invoices`} />
        <Stat label="Gross profit" value={taka(pl.grossProfit)} hint={pl.netSales ? `${((pl.grossProfit / pl.netSales) * 100).toFixed(1)}% margin` : undefined} tone="good" />
        <Stat label="Expenses" value={taka(pl.expenses)} tone="bad" />
        <Stat label="Net profit" value={taka(pl.netProfit)} tone={pl.netProfit >= 0 ? "good" : "bad"} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-semibold">Profit & loss statement</h2>
          <table className="tbl"><tbody>
            <tr><td>Gross sales</td><td className="text-right">{taka(pl.grossSales)}</td></tr>
            <tr><td>− Discounts</td><td className="text-right">{taka(pl.discount)}</td></tr>
            <tr className="font-semibold"><td>Net sales</td><td className="text-right">{taka(pl.netSales)}</td></tr>
            <tr><td>− Cost of goods sold</td><td className="text-right">{taka(pl.cogs)}</td></tr>
            <tr className="font-semibold"><td>Gross profit</td><td className="text-right">{taka(pl.grossProfit)}</td></tr>
            <tr><td>+ Delivery charges collected</td><td className="text-right">{taka(pl.delivery)}</td></tr>
            {pl.expenseByCat.map((e) => <tr key={e.category}><td className="pl-6 text-zinc-600">− {e.category}</td><td className="text-right">{taka(e.amount)}</td></tr>)}
            <tr className="text-lg font-bold"><td>Net profit</td><td className={`text-right ${pl.netProfit >= 0 ? "text-emerald-600" : "text-red-600"}`}>{taka(pl.netProfit)}</td></tr>
          </tbody></table>
          <div className="mt-3 flex gap-4 text-sm text-zinc-600">{pl.byChannel.map((c) => <span key={c.channel}>{c.channel === "POS" ? "Showroom" : "Online"}: <b>{taka(c.total)}</b> ({c.count})</span>)}</div>
        </section>
        <section className="card">
          <h2 className="mb-3 font-semibold">Daily sales</h2>
          <div className="space-y-1">
            {daily.map((d) => (
              <div key={d.day} className="flex items-center gap-2 text-xs">
                <span className="w-20 text-zinc-500">{d.day.slice(5)}</span>
                <div className="h-4 rounded bg-red-500" style={{ width: `${(d.total / max) * 70}%` }} />
                <span className="font-medium">{taka(d.total)}</span>
              </div>
            ))}
            {!daily.length && <p className="text-sm text-zinc-500">No sales in this period.</p>}
          </div>
        </section>
        <section className="card">
          <h2 className="mb-3 font-semibold">Top selling parts</h2>
          <table className="tbl"><thead><tr><th>Product</th><th className="text-right">Qty</th><th className="text-right">Revenue</th><th className="text-right">Profit</th></tr></thead><tbody>
            {top.map((t) => <tr key={t.name}><td>{t.name}</td><td className="text-right">{t.qty}</td><td className="text-right">{taka(t.revenue)}</td><td className="text-right text-emerald-700">{taka(t.profit)}</td></tr>)}
          </tbody></table>
        </section>
        <section className="card">
          <h2 className="mb-3 font-semibold">Stock & payables (today)</h2>
          <table className="tbl"><tbody>
            <tr><td>Units in stock</td><td className="text-right">{val.units}</td></tr>
            <tr><td>Stock value at cost</td><td className="text-right font-semibold">{taka(val.cost)}</td></tr>
            <tr><td>Stock value at sale price</td><td className="text-right">{taka(val.retail)}</td></tr>
            {dues.map((d) => <tr key={d.id}><td>Due to {d.name}</td><td className="text-right text-red-600">{taka(d.balanceDue)}</td></tr>)}
          </tbody></table>
        </section>
      </div>
    </>
  );
}
