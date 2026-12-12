import { Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { toNum, taka } from "@/lib/format";
import { PageHeader, Flash } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { dealerPrice } from "@/lib/wholesale";
import { saveTierAction, deleteTierAction } from "../actions";

export const metadata = { title: "Dealer price tiers" };

export default async function Tiers({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  const tiers = await db.dealerTier.findMany({ orderBy: { discountPct: "asc" }, include: { _count: { select: { customers: true } } } });
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Dealer price tiers" crumbs={[{ label: "Dealers", href: "/admin/dealers" }]} />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <div className="card mb-5 text-sm text-zinc-600">
        <p>The tier % comes off the <b>profit</b> in the retail price, not the whole price, so a dealer never pays below cost.</p>
        <p className="mt-1">A product with no cost price yet (never received through a purchase) sells to dealers at retail, because its profit isn&apos;t known.</p>
        <p className="mt-1">Example: cost {taka(800)}, retail {taka(1000)} (profit {taka(200)}). At 25%, the dealer pays {taka(800)} + 75% of {taka(200)} = <b>{taka(dealerPrice(1000, 800, 25))}</b>.</p>
      </div>
      <div className="card overflow-x-auto p-0">
        <table className="tbl"><thead><tr><th>Tier</th><th className="w-36">% off profit</th><th>Example (cost 800 / retail 1,000)</th><th>Dealers</th><th></th></tr></thead><tbody>
          {tiers.map((t) => (
            <tr key={t.id}>
              <td colSpan={2}>
                <form action={saveTierAction} className="flex gap-2"><input type="hidden" name="id" value={t.id} />
                  <input className="input" name="name" defaultValue={t.name} required minLength={2} maxLength={40} aria-label="Tier name" />
                  <input className="input w-24" name="discountPct" type="number" min={0} max={100} step="0.5" defaultValue={toNum(t.discountPct)} required aria-label="% off profit" />
                  <button className="btn-dark">Save</button></form>
              </td>
              <td>{taka(dealerPrice(1000, 800, toNum(t.discountPct)))}</td>
              <td>{t._count.customers}</td>
              <td>{!t._count.customers && <form action={deleteTierAction.bind(null, t.id)}><button className="btn-ghost px-2 text-red-600" aria-label={`Delete ${t.name}`}><Trash2 size={16} /></button></form>}</td>
            </tr>
          ))}
          {!tiers.length && <tr><td colSpan={5} className="text-zinc-500">No tiers yet.</td></tr>}
        </tbody></table>
      </div>
      <form action={saveTierAction} className="card mt-5 flex flex-wrap items-end gap-2">
        <div className="flex-1"><label className="label">New tier name</label><input className="input" name="name" required minLength={2} maxLength={40} placeholder="e.g. Garage, Dealer, Gold dealer" /></div>
        <div><label className="label">% off profit</label><input className="input w-28" name="discountPct" type="number" min={0} max={100} step="0.5" required placeholder="25" /></div>
        <button className="btn">Add tier</button>
      </form>
      <p className="mt-3 text-xs text-zinc-500">Changing a tier changes prices for new sales only; past invoices keep the price they were sold at.</p>
    </div>
  );
}
