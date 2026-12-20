import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { taka, dt, dhakaMonthStart, parseDhakaDate, toInputDate } from "@/lib/format";
import { PageHeader, Badge, Pager, Empty } from "@/components/ui";
import { type SP, one } from "@/lib/flash";

const PER = 40;

export default async function Sales({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const sp = await searchParams;
  const from = parseDhakaDate(one(sp.from), dhakaMonthStart());
  const toDay = parseDhakaDate(one(sp.to), new Date(Date.now()));
  const to = one(sp.to) ? new Date(toDay.getTime() + 86400_000) : new Date(Date.now() + 1000);
  const channel = one(sp.channel), q = one(sp.q);
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const where: Prisma.SaleWhereInput = {
    createdAt: { gte: from, lt: to },
    ...(channel === "POS" || channel === "ONLINE" ? { channel } : {}),
    ...(q ? { OR: [{ invoiceNo: { contains: q, mode: "insensitive" } }, { customerName: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const [sales, rows, count, sum] = await Promise.all([
    db.sale.findMany({ where, orderBy: { createdAt: "desc" }, include: { cashier: true }, skip: (page - 1) * PER, take: PER }),
    db.sale.count({ where }), // rows incl. credit notes (for paging)
    db.sale.count({ where: { ...where, kind: "SALE" } }),
    db.sale.aggregate({ where, _sum: { total: true } }),
  ]);
  const qs = new URLSearchParams({ from: toInputDate(from), to: one(sp.to), channel, q }).toString();
  return (
    <>
      <PageHeader title="Sales & invoices" sub={`${count} invoices · ${taka(sum._sum.total)} after returns`} />
      <form className="mb-4 flex flex-wrap items-end gap-2">
        <div><label className="label">From</label><input className="input" type="date" name="from" defaultValue={toInputDate(from)} /></div>
        <div><label className="label">To</label><input className="input" type="date" name="to" defaultValue={one(sp.to)} /></div>
        <div><label className="label">Channel</label><select className="input" name="channel" defaultValue={channel}><option value="">All</option><option value="POS">Showroom (POS)</option><option value="ONLINE">Online</option></select></div>
        <div><label className="label">Search</label><input className="input" name="q" defaultValue={q} placeholder="Invoice / customer" /></div>
        <button className="btn-dark">Filter</button>
      </form>
      {sales.length ? (
        <div className="card overflow-x-auto p-0"><table className="tbl tbl-stack"><thead><tr><th>Invoice</th><th>Date</th><th>Channel</th><th>Customer</th><th>Payment</th><th>By</th><th className="text-right">Total</th></tr></thead><tbody>
          {sales.map((s) => (
            <tr key={s.id} className="rowlink"><td><Link className="rowlink-main font-medium text-zinc-900 underline-offset-2 hover:underline" href={`/admin/sales/${s.id}`}>{s.invoiceNo}</Link>{s.kind === "RETURN" && <span className="ml-1.5 rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-medium text-rose-700">Return</span>}</td><td>{dt(s.createdAt)}</td><td><Badge v={s.channel} /></td>
              <td>{s.customerName}</td><td>{s.paymentMethod}</td><td className="text-xs" data-l="By">{s.cashier?.name ?? "—"}</td><td className={`st-r text-right font-semibold ${s.kind === "RETURN" ? "text-rose-700" : ""}`}>{taka(s.total)}</td></tr>
          ))}
        </tbody></table></div>
      ) : <Empty>No sales in this period.</Empty>}
      <Pager total={rows} per={PER} page={page} pages={Math.ceil(rows / PER)} base={`/admin/sales?${qs}`} />
    </>
  );
}
