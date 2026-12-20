import { Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { taka, dt } from "@/lib/format";
import { PageHeader, Flash, Badge } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { saveSupplier, recordSupplierPayment } from "../actions";

export default async function SupplierDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireUser(MANAGERS);
  const { id } = await params;
  const sp = await searchParams;
  const s = await db.supplier.findUnique({ where: { id }, include: {
    purchases: { orderBy: { createdAt: "desc" }, take: 30 }, payments: { orderBy: { createdAt: "desc" }, take: 30, include: { account: true } } } });
  const moneyAccounts = await db.account.findMany({ where: { isMoney: true, active: true, system: { notIn: ["COD_REC", "SSL_CLEAR"] } }, orderBy: { code: "asc" } });
  if (!s) notFound();
  return (
    <>
      <PageHeader title={s.name} sub={`Balance due: ${taka(s.balanceDue)}`} actions={<Link className="btn" href={`/admin/purchases/new?supplier=${s.id}`}><Plus size={16} /> New purchase</Link>} />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4">
          <form action={saveSupplier} className="card space-y-2">
            <h2 className="font-semibold">Details</h2><input type="hidden" name="id" value={s.id} />
            <input className="input" name="name" defaultValue={s.name} required /><input className="input" name="phone" defaultValue={s.phone} placeholder="Phone" />
            <input className="input" name="address" defaultValue={s.address} placeholder="Address" /><button className="btn-dark w-full">Save</button>
          </form>
          <form action={recordSupplierPayment.bind(null, s.id)} className="card space-y-2">
            <h2 className="font-semibold">Pay supplier</h2>
            <input className="input" name="amount" type="number" step="0.01" min="1" placeholder="Amount ৳" required />
            <select className="input" name="accountId" aria-label="Paid from">{moneyAccounts.map((a) => <option key={a.id} value={a.id}>Paid from: {a.name}</option>)}</select>
            <input className="input" name="note" placeholder="Note / reference" /><button className="btn w-full">Record payment</button>
          </form>
        </div>
        <div className="space-y-6 lg:col-span-2">
          <div className="card p-0"><h2 className="p-4 pb-0 font-semibold">Purchases</h2><table className="tbl"><tbody>
            {s.purchases.map((p) => <tr key={p.id} className="rowlink"><td><Link className="rowlink-main font-medium text-zinc-900 underline-offset-2 hover:underline" href={`/admin/purchases/${p.id}`}>{p.purchaseNo}</Link></td><td>{dt(p.createdAt)}</td><td><Badge v={p.status} /></td><td className="text-right">{taka(p.total)}</td></tr>)}
            {!s.purchases.length && <tr><td className="text-zinc-500">No purchases yet.</td></tr>}
          </tbody></table></div>
          <div className="card p-0"><h2 className="p-4 pb-0 font-semibold">Payments</h2><table className="tbl"><tbody>
            {s.payments.map((p) => <tr key={p.id}><td>{dt(p.createdAt)}</td><td>{p.account?.name ?? p.method}</td><td className="text-xs">{p.note}</td><td className="text-right text-emerald-700">{taka(p.amount)}</td></tr>)}
            {!s.payments.length && <tr><td className="text-zinc-500">No payments yet.</td></tr>}
          </tbody></table></div>
        </div>
      </div>
    </>
  );
}
