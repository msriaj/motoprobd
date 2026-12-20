import Link from "next/link";
import { Plus, Tags } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { taka, toNum } from "@/lib/format";
import { PageHeader, Flash, Pager, Stat, Empty } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { starterTiersAction } from "./actions";
import type { Prisma } from "@prisma/client";

export const metadata = { title: "Dealers" };
const PER = 50;

export default async function Dealers({ searchParams }: { searchParams: SP }) {
  const user = await requireUser();
  const isMgr = MANAGERS.includes(user.role);
  const sp = await searchParams;
  const q = one(sp.q), show = one(sp.show), tier = one(sp.tier);
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const where: Prisma.CustomerWhereInput = {
    isDealer: true,
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { shopName: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } : {}),
    ...(show === "due" ? { balanceDue: { gt: 0 } } : {}),
    ...(tier ? { tierId: tier } : {}),
  };
  const [list, count, tiers, sums, overLimit] = await Promise.all([
    db.customer.findMany({ where, orderBy: show === "due" ? { balanceDue: "desc" } : { shopName: "asc" }, skip: (page - 1) * PER, take: PER, include: { tier: true } }),
    db.customer.count({ where }),
    db.dealerTier.findMany({ orderBy: { discountPct: "asc" } }),
    db.customer.aggregate({ where: { isDealer: true }, _sum: { balanceDue: true }, _count: true }),
    db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*)::bigint AS n FROM "Customer" WHERE "isDealer" AND "balanceDue" > 0 AND "balanceDue" > "creditLimit"`,
  ]);
  const owing = await db.customer.count({ where: { isDealer: true, balanceDue: { gt: 0 } } });
  const qs = new URLSearchParams({ ...(q ? { q } : {}), ...(show ? { show } : {}), ...(tier ? { tier } : {}) }).toString();

  return (
    <>
      <PageHeader title="Dealers" sub="Wholesale buyers: tier prices at the counter and credit (baki)"
        actions={isMgr && <><Link href="/admin/dealers/tiers" className="btn-ghost"><Tags size={16} /> Price tiers</Link><Link href="/admin/dealers/new" className="btn"><Plus size={16} /> Add dealer</Link></>} />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Stat label="Total dealers owe" value={taka(sums._sum.balanceDue)} hint={`${owing} of ${sums._count} dealers owe money`} />
        <Stat label="Over credit limit" value={String(Number(overLimit[0]?.n ?? 0))} tone={Number(overLimit[0]?.n ?? 0) > 0 ? "bad" : undefined} hint="Owe more than their limit" />
        <Stat label="Price tiers" value={String(tiers.length)} hint={tiers.map((t) => `${t.name} ${toNum(t.discountPct)}%`).join(" · ") || "None yet"} />
      </div>
      {!tiers.length && isMgr && (
        <form action={starterTiersAction} className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
          <span className="flex-1">No price tiers yet. Start with <b>Garage 20%</b>, <b>Dealer 30%</b> and <b>Big dealer 40%</b> off profit? You can change them later.</span>
          <button className="btn">Add starter tiers</button>
        </form>
      )}
      <form className="mb-4 flex flex-wrap gap-2">
        <input className="input max-w-xs" name="q" defaultValue={q} placeholder="Shop, name or phone" />
        <select className="input w-auto" name="tier" defaultValue={tier}><option value="">All tiers</option>{tiers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <select className="input w-auto" name="show" defaultValue={show}><option value="">All dealers</option><option value="due">Owing money</option></select>
        <button className="btn-dark">Filter</button>
      </form>
      {!list.length ? <Empty>No dealers{q || show || tier ? " match" : " yet"}.</Empty> : (
        <div className="card overflow-x-auto p-0"><table className="tbl tbl-stack"><thead><tr><th>Shop / dealer</th><th>Phone</th><th>Tier</th><th className="text-right">Credit limit</th><th className="text-right">Owes</th><th className="text-right">Can still take</th></tr></thead><tbody>
          {list.map((c) => {
            const due = toNum(c.balanceDue), limit = toNum(c.creditLimit), left = limit - due;
            return (
              <tr key={c.id} className="rowlink">
                <td><Link href={`/admin/dealers/${c.id}`} className="rowlink-main font-medium text-zinc-900 underline-offset-2 hover:underline">{c.shopName || c.name}</Link>{c.shopName && <div className="text-xs text-zinc-500">{c.name}</div>}</td>
                <td><a href={`tel:${c.phone}`} className="text-zinc-700">{c.phone}</a></td>
                <td className="text-xs">{c.tier ? `${c.tier.name} · ${toNum(c.tier.discountPct)}%` : <span className="text-red-600">No tier</span>}</td>
                <td className="text-right" data-l="Limit">{limit ? taka(limit) : <span className="text-xs text-zinc-500">No credit</span>}</td>
                <td className={`st-r text-right font-semibold ${due > limit && due > 0 ? "text-red-600" : due > 0 ? "text-zinc-900" : due < 0 ? "text-emerald-700" : "text-zinc-400"}`}>{due < 0 ? `Advance ${taka(-due)}` : taka(due)}</td>
                <td data-l="Can take" className={`text-right ${left < 0 ? "text-red-600" : ""}`}>{limit ? taka(left) : "—"}</td>
              </tr>
            );
          })}
        </tbody></table></div>
      )}
      <Pager total={count} per={PER} page={page} pages={Math.ceil(count / PER)} base={`/admin/dealers?${qs}`} />
    </>
  );
}
