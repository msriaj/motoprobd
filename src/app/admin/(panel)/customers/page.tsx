import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { taka, dateOnly } from "@/lib/format";
import { PageHeader, Pager } from "@/components/ui";
import { type SP, one } from "@/lib/flash";

const PER = 50;

export default async function Customers({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const sp = await searchParams;
  const q = one(sp.q);
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const where = q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { phone: { contains: q } }] } : {};
  const [list, count] = await Promise.all([
    db.customer.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER, include: { _count: { select: { orders: true, sales: true } } } }),
    db.customer.count({ where }),
  ]);
  const totals = await db.sale.groupBy({ by: ["customerId"], where: { customerId: { in: list.map((c) => c.id) } }, _sum: { total: true } });
  const spent = new Map(totals.map((t) => [t.customerId, t._sum.total]));
  return (
    <>
      <PageHeader title="Customers" sub={`${count} customers`} />
      <form className="mb-4 flex gap-2"><input className="input max-w-xs" name="q" defaultValue={q} placeholder="Name or phone" /><button className="btn-dark">Search</button></form>
      <div className="card overflow-x-auto p-0"><table className="tbl"><thead><tr><th>Name</th><th>Phone</th><th>Address</th><th>Invoices</th><th>Online orders</th><th>Since</th><th className="text-right">Total spent</th></tr></thead><tbody>
        {list.map((c) => (
          <tr key={c.id}><td className="font-medium">{c.name}</td><td><a className="font-medium text-zinc-900 underline-offset-2 hover:underline" href={`tel:${c.phone}`}>{c.phone}</a></td><td className="text-xs">{c.address}</td>
            <td>{c._count.sales}</td><td>{c._count.orders}</td><td className="text-xs">{dateOnly(c.createdAt)}</td><td className="text-right font-semibold">{taka(spent.get(c.id))}</td></tr>
        ))}
      </tbody></table></div>
      <Pager total={count} per={PER} page={page} pages={Math.ceil(count / PER)} base={`/admin/customers?q=${encodeURIComponent(q)}`} />
    </>
  );
}
