import { notFound } from "next/navigation";
import { requireUser, MANAGERS } from "@/lib/auth";
import { db } from "@/lib/db";
import { taka, dt, toNum, dhakaMonthStart, parseDhakaDate, toInputDate, dateOnly } from "@/lib/format";
import { natural } from "@/lib/services/ledger";
import { PageHeader, Empty } from "@/components/ui";
import { type SP, one } from "@/lib/flash";

export default async function AccountBook({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireUser(MANAGERS);
  const { id } = await params;
  const sp = await searchParams;
  const a = await db.account.findUnique({ where: { id } });
  if (!a) notFound();
  const from = parseDhakaDate(one(sp.from), dhakaMonthStart());
  const toIncl = parseDhakaDate(one(sp.to), parseDhakaDate(toInputDate(new Date()), new Date()));
  const to = new Date(toIncl.getTime() + 86400_000);
  const [before, lines] = await Promise.all([
    db.journalLine.aggregate({ where: { accountId: id, entry: { date: { lt: from } } }, _sum: { debit: true, credit: true } }),
    db.journalLine.findMany({ where: { accountId: id, entry: { date: { gte: from, lt: to } } }, include: { entry: true }, orderBy: [{ entry: { date: "asc" } }, { entry: { no: "asc" } }], take: 2000 }),
  ]);
  const opening = natural(a.type, toNum(before._sum.debit ?? 0), toNum(before._sum.credit ?? 0));
  let run = opening;
  const rows = lines.map((l) => { run += natural(a.type, toNum(l.debit), toNum(l.credit)); return { l, bal: run }; });
  const inc = (d: number, c: number) => (a.type === "ASSET" || a.type === "EXPENSE" ? [d, c] : [c, d]);
  return (
    <>
      <PageHeader title={a.name} sub={`${a.code} · ${dateOnly(from)} – ${dateOnly(toIncl)}`} crumbs={[{ label: "Accounts", href: "/admin/accounts" }]} />
      <form className="mb-4 flex flex-wrap items-end gap-2">
        <div><label className="label">From</label><input className="input" type="date" name="from" defaultValue={toInputDate(from)} /></div>
        <div><label className="label">To</label><input className="input" type="date" name="to" defaultValue={toInputDate(toIncl)} /></div>
        <button className="btn-dark">Show</button>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="tbl">
          <thead><tr><th>Date</th><th>Ref</th><th>Details</th><th className="text-right">In</th><th className="text-right">Out</th><th className="text-right">Balance</th></tr></thead>
          <tbody>
            <tr className="bg-zinc-50"><td colSpan={5} className="text-xs font-medium">Opening balance</td><td className="text-right font-medium">{taka(opening)}</td></tr>
            {rows.map(({ l, bal }) => { const [i, o] = inc(toNum(l.debit), toNum(l.credit)); return (
              <tr key={l.id}><td className="whitespace-nowrap text-xs">{dt(l.entry.date)}</td><td className="text-xs text-zinc-500">{l.entry.no}</td><td className="text-xs">{l.entry.memo}</td>
                <td className="text-right text-emerald-700">{i ? taka(i) : ""}</td><td className="text-right text-red-600">{o ? taka(o) : ""}</td><td className="text-right font-medium">{taka(bal)}</td></tr>
            ); })}
            <tr className="bg-zinc-50"><td colSpan={5} className="text-xs font-semibold">Closing balance</td><td className="text-right font-semibold">{taka(run)}</td></tr>
          </tbody>
        </table>
      </div>
      {!rows.length && <div className="mt-4"><Empty>No entries in this period.</Empty></div>}
    </>
  );
}
