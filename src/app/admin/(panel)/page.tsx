import Link from "next/link";
import {
  ShoppingCart, Receipt, TrendingUp, Boxes, TriangleAlert, HandCoins, Wallet, ArrowUpRight, Clock, CalendarDays, Plus, PackagePlus, CircleCheck,
} from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { profitAndLoss, lowStock, lowStockCount, stockValuation, dailySales } from "@/lib/services/reports";
import { taka, dt, dhakaDayStart, dhakaMonthStart, toInputDate } from "@/lib/format";
import { PageHeader, Stat, Badge, Flash, Avatar } from "@/components/ui";
import { MiniBars, Progress, Sparkline, AreaChart, Donut } from "@/components/admin/charts";
import { type SP, one } from "@/lib/flash";

const DAY = 86400_000;

/** Fill missing days with 0 so charts have one point per day. */
function series(rows: { day: string; total: number }[], from: Date, days: number) {
  const m = new Map(rows.map((r) => [r.day, r.total]));
  return Array.from({ length: days }, (_, i) => {
    const key = toInputDate(new Date(from.getTime() + i * DAY));
    return { day: key, total: m.get(key) ?? 0 };
  });
}
const compact = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n)));

export default async function Dashboard({ searchParams }: { searchParams: SP }) {
  const user = await requireUser();
  const sp = await searchParams;
  const isMgr = user.role !== "CASHIER";
  const now = new Date();
  const today = dhakaDayStart(now);
  const tomorrow = new Date(today.getTime() + DAY);
  const from30 = new Date(today.getTime() - 29 * DAY);
  const from60 = new Date(today.getTime() - 59 * DAY);
  const monthStart = dhakaMonthStart(now);

  const [todayPL, yesterdayPL, monthPL, low, pendingOrders, recent, saleCount, valuation, dues, daily60, ordersMonth, deliveredMonth, lowCount, pendingCount] = await Promise.all([
    profitAndLoss(today, tomorrow),
    profitAndLoss(new Date(today.getTime() - DAY), today),
    profitAndLoss(monthStart, tomorrow),
    lowStock(6),
    db.order.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "desc" }, take: 6 }),
    db.sale.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { cashier: true } }),
    db.sale.count(),
    stockValuation(),
    db.supplier.aggregate({ _sum: { balanceDue: true } }),
    dailySales(from60, tomorrow),
    db.order.count({ where: { createdAt: { gte: monthStart } } }),
    db.order.count({ where: { createdAt: { gte: monthStart }, status: "DELIVERED" } }),
    lowStockCount(),
    db.order.count({ where: { status: "PENDING" } }),
  ]);

  const prev30 = series(daily60, from60, 30);
  const last30 = series(daily60, from30, 30);
  const last7 = last30.slice(-7).map((d) => d.total);
  const monthDays = series(daily60, monthStart, Math.max(1, Math.round((tomorrow.getTime() - monthStart.getTime()) / DAY)));
  const total30 = last30.reduce((s, d) => s + d.total, 0);
  const totalPrev = prev30.reduce((s, d) => s + d.total, 0);
  const growth = totalPrev ? ((total30 - totalPrev) / totalPrev) * 100 : null;
  const todaySales = todayPL.netSales + todayPL.delivery;
  const ydaySales = yesterdayPL.netSales + yesterdayPL.delivery;
  const channel = monthPL.byChannel;
  const pos = channel.find((c) => c.channel === "POS")?.total ?? 0;
  const online = channel.find((c) => c.channel === "ONLINE")?.total ?? 0;

  return (
    <>
      <PageHeader title="Dashboard" sub={`Welcome back, ${user.name.split(" ")[0]} — here's what's happening at the showroom today.`}
        actions={<>
          {isMgr && <Link href="/admin/purchases/new" className="btn-ghost"><PackagePlus size={16} /> New purchase</Link>}
          <Link href="/admin/pos" className="btn"><Plus size={16} /> New sale</Link>
        </>} />
      <Flash err={one(sp.denied) ? "You don't have access to that page." : undefined} />

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <Stat label="Today's sales" value={taka(todaySales)} icon={Receipt}
          foot={<>Yesterday <b className="text-zinc-800">{taka(ydaySales)}</b> · {todayPL.invoices} invoice{todayPL.invoices === 1 ? "" : "s"} today</>}>
          <MiniBars data={last7} />
          <div className="mt-2 flex justify-between text-[11px] text-zinc-400"><span>7 days ago</span><span>Today</span></div>
        </Stat>
        <Stat label="Online orders" value={String(pendingCount)} hint="Waiting for confirmation" icon={ShoppingCart} tone={pendingCount ? "warn" : undefined}
          foot={<>{deliveredMonth} of {ordersMonth} orders delivered this month</>}>
          <Progress value={deliveredMonth} max={ordersMonth} />
          <div className="mt-3 flex justify-between text-xs"><span className="text-zinc-500">Delivered</span><b className="text-zinc-800">{ordersMonth ? Math.round((deliveredMonth / ordersMonth) * 100) : 0}%</b></div>
        </Stat>
        {isMgr ? (
          <Stat label="Profit this month" value={taka(monthPL.netProfit)} icon={TrendingUp} tone={monthPL.netProfit >= 0 ? "good" : "bad"}
            foot={<>Gross {taka(monthPL.grossProfit)} − expenses {taka(monthPL.expenses)}</>}>
            <Sparkline data={monthDays.map((d) => d.total)} height={56} />
          </Stat>
        ) : (
          <Stat label="Invoices today" value={String(todayPL.invoices)} icon={Receipt} foot="Counter + online" />
        )}
        <Stat label="Low stock" value={`${lowCount} item${lowCount === 1 ? "" : "s"}`} icon={TriangleAlert} tone={low.length ? "bad" : "good"}
          foot={isMgr ? <Link href="/admin/products?filter=low" className="hover:text-zinc-900">View all low-stock parts →</Link> : "Tell the manager to reorder"}>
          <div className="space-y-2">
            {low.slice(0, 3).map((p) => (
              <div key={p.id} className="flex items-center justify-between text-xs"><span className="truncate pr-2 text-zinc-600">{p.name}</span><b className={p.stock === 0 ? "text-red-600" : "text-amber-600"}>{p.stock}</b></div>
            ))}
            {!low.length && <div className="flex items-center gap-1.5 text-xs text-emerald-700"><CircleCheck size={14} /> All parts above reorder level</div>}
          </div>
        </Stat>
      </div>

      {isMgr && (
        <section className="mt-5 rounded-xl border border-zinc-200 bg-white">
          <div className="grid gap-6 border-b border-zinc-100 p-6 md:grid-cols-4">
            {[
              { icon: Receipt, label: "Sales · last 30 days", value: taka(total30), sub: growth === null ? "No sales in the 30 days before" : `${growth >= 0 ? "+" : ""}${growth.toFixed(1)}% vs previous 30 days` },
              { icon: Boxes, label: "Stock value (cost)", value: taka(valuation.cost), sub: `${valuation.units} units · retail ${taka(valuation.retail)}` },
              { icon: HandCoins, label: "Supplier dues", value: taka(dues._sum.balanceDue), sub: "Payable to suppliers" },
              { icon: Wallet, label: "Expenses this month", value: taka(monthPL.expenses), sub: `${monthPL.expenseByCat.length} categories` },
            ].map((k) => (
              <div key={k.label} className="text-center">
                <div className="flex items-center justify-center gap-1.5 text-xs text-zinc-500"><k.icon size={14} /> {k.label}</div>
                <div className="mt-2 text-2xl font-bold tracking-tight text-zinc-900">{k.value}</div>
                <div className="mt-1 text-xs text-zinc-500">{k.sub}</div>
              </div>
            ))}
          </div>
          <div className="p-6">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
              <span className="flex items-center gap-1.5"><CalendarDays size={14} /> Daily sales, last 30 days</span>
              <span className="flex items-center gap-4">
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-zinc-900" /> Last 30 days</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-zinc-300 bg-zinc-100" /> Previous 30 days</span>
              </span>
            </div>
            <AreaChart labels={last30.map((d) => d.day.slice(8) + "/" + d.day.slice(5, 7))} series={last30.map((d) => d.total)} compare={prev30.map((d) => d.total)} format={compact} />
          </div>
          <div className="flex flex-wrap justify-between gap-2 border-t border-zinc-100 px-6 py-3 text-xs text-zinc-500">
            <span className="flex items-center gap-1.5"><Clock size={14} /> Updated {dt(now)}</span>
            <Link href="/admin/reports" className="flex items-center gap-1 hover:text-zinc-900">Full reports <ArrowUpRight size={14} /></Link>
          </div>
        </section>
      )}

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white xl:col-span-2">
          <div className="card-head">
            <h2 className="card-title">Recent Sales</h2>
            <div className="flex gap-2"><Link href="/admin/pos" className="btn-ghost py-1.5"><Plus size={15} /> New Sale</Link><Link href="/admin/sales" className="btn py-1.5"><Receipt size={15} /> All Invoices</Link></div>
          </div>
          <div className="overflow-x-auto">
            <table className="tbl tbl-stack">
              <thead><tr><th>Customer</th><th>Channel</th><th>Payment</th><th>Date</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                {recent.map((s) => (
                  <tr key={s.id} className="rowlink">
                    <td><div className="flex items-center gap-3"><Avatar name={s.customerName} />
                      <div><div className="text-xs text-zinc-500">{s.customerName}</div><Link href={`/admin/sales/${s.id}`} className="rowlink-main font-semibold text-zinc-900 hover:underline">#{s.invoiceNo}</Link></div></div></td>
                    <td><Badge v={s.channel} /></td>
                    <td className="text-xs">{s.paymentMethod}</td>
                    <td className="whitespace-nowrap text-xs">{dt(s.createdAt)}</td>
                    <td className="st-r text-right font-semibold text-zinc-900">{taka(s.total)}</td>
                  </tr>
                ))}
                {!recent.length && <tr><td colSpan={5} className="py-8 text-center text-zinc-500">No sales yet.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="flex justify-between border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">
            <span>Showing <b className="text-zinc-900">{recent.length}</b> of <b className="text-zinc-900">{saleCount}</b> invoices</span>
            <Link href="/admin/sales" className="hover:text-zinc-900">View all →</Link>
          </div>
        </section>

        <div className="space-y-5">
          <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
            <div className="card-head"><h2 className="card-title">Pending Online Orders</h2><Link href="/admin/orders?status=PENDING" className="text-xs text-zinc-500 hover:text-zinc-900">View all</Link></div>
            <ul className="divide-y divide-zinc-100">
              {pendingOrders.map((o) => (
                <li key={o.id}><Link href={`/admin/orders/${o.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-zinc-50">
                  <Avatar name={o.name} size={32} />
                  <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium text-zinc-900">{o.name}</div><div className="text-xs text-zinc-500">{o.orderNo} · {o.paymentMethod}</div></div>
                  <span className="text-sm font-semibold">{taka(o.total)}</span>
                </Link></li>
              ))}
              {!pendingOrders.length && <li className="flex items-center gap-2 px-5 py-6 text-sm text-zinc-500"><CircleCheck size={16} className="text-emerald-600" /> No orders waiting</li>}
            </ul>
          </section>
          {isMgr && (
            <section className="rounded-xl border border-zinc-200 bg-white">
              <div className="card-head"><h2 className="card-title">Sales by Channel</h2><span className="text-xs text-zinc-500">This month</span></div>
              <div className="flex items-center gap-6 p-5">
                <Donut parts={[{ label: "Showroom", value: pos, color: "#18181b" }, { label: "Online", value: online, color: "#a1a1aa" }]} size={120} />
                <div className="space-y-3 text-sm">
                  <div><div className="flex items-center gap-2 text-zinc-500"><span className="h-2.5 w-2.5 rounded-full bg-zinc-900" /> Showroom</div><div className="font-semibold">{taka(pos)}</div></div>
                  <div><div className="flex items-center gap-2 text-zinc-500"><span className="h-2.5 w-2.5 rounded-full bg-zinc-400" /> Online</div><div className="font-semibold">{taka(online)}</div></div>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
