import Link from "next/link";
import { requireUser, MANAGERS } from "@/lib/auth";
import { db } from "@/lib/db";
import { taka, dt, toNum } from "@/lib/format";
import { PageHeader, Pager, Empty } from "@/components/ui";
import { type SP, one } from "@/lib/flash";

const PER = 30;
const SOURCES = ["SALE", "RETURN", "ORDER_PAYMENT", "REFUND", "PURCHASE", "SUPPLIER_PAYMENT", "EXPENSE", "STOCK_ADJUSTMENT", "OPENING_STOCK", "TRANSFER", "CAPITAL", "DRAWINGS", "OPENING"];

export default async function Journal({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  const src = SOURCES.includes(one(sp.src) ?? "") ? one(sp.src)! : undefined;
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const where = src ? { source: src } : {};
  const [total, entries] = await Promise.all([
    db.journalEntry.count({ where }),
    db.journalEntry.findMany({ where, orderBy: [{ date: "desc" }, { no: "desc" }], skip: (page - 1) * PER, take: PER, include: { lines: { include: { account: true } }, user: true } }),
  ]);
  return (
    <>
      <PageHeader title="Journal" sub="Every posting, debit = credit" crumbs={[{ label: "Accounts", href: "/admin/accounts" }]} />
      <div className="mb-4 flex flex-wrap gap-1.5 text-xs">
        <Link href="/admin/accounts/journal" className={`rounded-full border px-3 py-1 ${!src ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200"}`}>All</Link>
        {SOURCES.map((s) => <Link key={s} href={`/admin/accounts/journal?src=${s}`} className={`rounded-full border px-3 py-1 ${src === s ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200"}`}>{s.replace(/_/g, " ").toLowerCase()}</Link>)}
      </div>
      {entries.length ? (
        <div className="space-y-3">
          {entries.map((e) => (
            <div key={e.id} className="card p-0">
              <div className="flex flex-wrap justify-between gap-2 border-b border-zinc-100 px-4 py-2 text-xs"><span><b>{e.no}</b> · {e.source.replace(/_/g, " ").toLowerCase()} · {e.memo}</span><span className="text-zinc-500">{dt(e.date)}{e.user ? ` · ${e.user.name}` : ""}</span></div>
              <table className="tbl"><tbody>
                {e.lines.map((l) => (
                  <tr key={l.id}><td className={toNum(l.credit) ? "pl-10" : ""}><Link href={`/admin/accounts/${l.accountId}`} className="hover:underline">{l.account.code} · {l.account.name}</Link></td>
                    <td className="w-32 text-right">{toNum(l.debit) ? taka(l.debit) : ""}</td><td className="w-32 text-right">{toNum(l.credit) ? taka(l.credit) : ""}</td></tr>
                ))}
              </tbody></table>
            </div>
          ))}
        </div>
      ) : <Empty>No journal entries yet.</Empty>}
      <div className="mt-4"><Pager page={page} pages={Math.max(1, Math.ceil(total / PER))} base={`/admin/accounts/journal${src ? `?src=${src}` : ""}`} total={total} per={PER} /></div>
    </>
  );
}
