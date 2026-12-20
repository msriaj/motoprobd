import { Plus } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { taka, dt } from "@/lib/format";
import { PageHeader, Badge, Empty } from "@/components/ui";

export default async function Purchases() {
  await requireUser(MANAGERS);
  const list = await db.purchase.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { supplier: true, _count: { select: { items: true } } } });
  return (
    <>
      <PageHeader title="Purchases" sub="Buying stock from suppliers" actions={<Link className="btn" href="/admin/purchases/new"><Plus size={16} /> New purchase</Link>} />
      {list.length ? (
        <div className="card overflow-x-auto p-0"><table className="tbl tbl-stack"><thead><tr><th>PO</th><th>Supplier</th><th>Date</th><th>Items</th><th>Status</th><th className="text-right">Total</th></tr></thead><tbody>
          {list.map((p) => (
            <tr key={p.id} className="rowlink"><td><Link className="rowlink-main font-medium text-zinc-900 underline-offset-2 hover:underline" href={`/admin/purchases/${p.id}`}>{p.purchaseNo}</Link></td><td>{p.supplier.name}{p.supplierRef && <div className="text-xs text-zinc-500">inv. {p.supplierRef}</div>}</td><td>{dt(p.createdAt)}</td>
              <td data-l="Items">{p._count.items}</td><td><Badge v={p.status} /></td><td className="st-r text-right font-semibold">{taka(p.total)}</td></tr>
          ))}
        </tbody></table></div>
      ) : <Empty>No purchases yet. Create one to receive stock from a supplier.</Empty>}
    </>
  );
}
