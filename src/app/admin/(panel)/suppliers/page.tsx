import { Plus } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { taka } from "@/lib/format";
import { PageHeader, Flash } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { saveSupplier } from "./actions";

export default async function Suppliers({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  const list = await db.supplier.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { purchases: true } } } });
  const totalDue = list.reduce((s, x) => s + Number(x.balanceDue), 0);
  return (
    <>
      <PageHeader title="Suppliers" sub={`Total due to suppliers: ${taka(totalDue)}`} />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <form action={saveSupplier} className="card mb-4 grid gap-2 md:grid-cols-4">
        <input className="input" name="name" placeholder="Supplier name" required />
        <input className="input" name="phone" placeholder="Phone" />
        <input className="input" name="address" placeholder="Address" />
        <button className="btn"><Plus size={16} /> Add supplier</button>
      </form>
      <div className="card overflow-x-auto p-0"><table className="tbl tbl-stack"><thead><tr><th>Name</th><th>Phone</th><th>Address</th><th>Purchases</th><th className="text-right">Due</th></tr></thead><tbody>
        {list.map((s) => (
          <tr key={s.id} className="rowlink"><td><Link className="rowlink-main font-medium text-zinc-900 underline-offset-2 hover:underline" href={`/admin/suppliers/${s.id}`}>{s.name}</Link></td><td>{s.phone}</td><td className="text-xs">{s.address}</td>
            <td data-l="Purchases">{s._count.purchases}</td><td className={`st-r text-right font-semibold ${Number(s.balanceDue) > 0 ? "text-red-600" : ""}`}>{taka(s.balanceDue)}</td></tr>
        ))}
      </tbody></table></div>
    </>
  );
}
