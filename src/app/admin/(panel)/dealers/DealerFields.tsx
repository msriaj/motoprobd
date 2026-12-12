import { toNum } from "@/lib/format";

type Tier = { id: string; name: string; discountPct: unknown };
type Dealer = { name: string; shopName: string; phone: string; address: string; tierId: string | null; creditLimit: unknown; openingDue: unknown; note: string };

/** Shared fields for the add-dealer and edit-dealer forms. */
export function DealerFields({ tiers, d }: { tiers: Tier[]; d?: Dealer }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div><label className="label">Shop / garage name</label><input className="input" name="shopName" defaultValue={d?.shopName} placeholder="e.g. Rahman Motors" maxLength={120} /></div>
      <div><label className="label">Contact person *</label><input className="input" name="name" defaultValue={d?.name} required minLength={2} maxLength={100} /></div>
      <div><label className="label">Phone *</label><input className="input" name="phone" defaultValue={d?.phone} required pattern="01\d{9}" placeholder="01XXXXXXXXX" title="11 digits starting with 01" /></div>
      <div><label className="label">Price tier *</label>
        <select className="input" name="tierId" defaultValue={d?.tierId ?? tiers[0]?.id ?? ""} required>
          <option value="" disabled>Choose…</option>
          {tiers.map((t) => <option key={t.id} value={t.id}>{t.name} · {toNum(t.discountPct as number)}% off profit</option>)}
        </select></div>
      <div><label className="label">Credit limit (৳)</label><input className="input" name="creditLimit" type="number" min={0} step="1" defaultValue={d ? toNum(d.creditLimit as number) : 0} />
        <p className="mt-1 text-xs text-zinc-500">Most they may owe. 0 = no credit, pay in full.</p></div>
      <div><label className="label">Opening due (৳)</label><input className="input" name="openingDue" type="number" min={0} step="0.01" defaultValue={d ? toNum(d.openingDue as number) : 0} />
        <p className="mt-1 text-xs text-zinc-500">What they already owed before (old baki khata).</p></div>
      <div className="sm:col-span-2"><label className="label">Address</label><input className="input" name="address" defaultValue={d?.address} maxLength={300} /></div>
      <div className="sm:col-span-2"><label className="label">Note</label><input className="input" name="note" defaultValue={d?.note} maxLength={500} placeholder="e.g. pays every Thursday" /></div>
    </div>
  );
}
