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
  const where = q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { phone: { contains: q } }, { address: { contains: q, mode: "insensitive" as const } }, { shopName: { contains: q, mode: "insensitive" as const } }] } : {};
  const [list, count] = await Promise.all([
    db.customer.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER, include: { _count: { select: { orders: true, sales: true } } } }),
    db.customer.count({ where }),
  ]);
  const totals = await db.sale.groupBy({ by: ["customerId"], where: { customerId: { in: list.map((c) => c.id) } }, _sum: { total: true } });
  const spent = new Map(totals.map((t) => [t.customerId, t._sum.total]));
  return (
    <>
      <PageHeader title="Customers" sub={`${count} customers`} />
      <form className="mb-4 flex gap-2"><input className="input max-w-xs" name="q" defaultValue={q} placeholder="Name, phone or address" /><button className="btn-dark">Search</button></form>
      <div className="card overflow-x-auto p-0"><table className="tbl tbl-stack"><thead><tr><th>Name</th><th>Phone</th><th>Address</th><th>Invoices</th><th>Online orders</th><th>Since</th><th className="text-right">Total spent</th></tr></thead><tbody>
        {list.map((c) => (
          <tr key={c.id} className={c.isDealer ? "rowlink" : undefined}><td className="font-medium">{c.isDealer ? <a href={`/admin/dealers/${c.id}`} className="rowlink-main underline-offset-2 hover:underline">{c.shopName || c.name}</a> : c.name}{c.isDealer && <span className="ml-1.5 rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] font-semibold text-white">DEALER</span>}</td><td><a className="font-medium text-zinc-900 underline-offset-2 hover:underline" href={`tel:${c.phone}`}>{c.phone}</a></td><td className="text-xs">{c.address}</td>
            <td data-l="Invoices">{c._count.sales}</td><td data-l="Orders">{c._count.orders}</td><td className="text-xs" data-l="Since">{dateOnly(c.createdAt)}</td><td className="st-r text-right font-semibold">{taka(spent.get(c.id))}</td></tr>
        ))}
      </tbody></table></div>
      <Pager total={count} per={PER} page={page} pages={Math.ceil(count / PER)} base={`/admin/customers?q=${encodeURIComponent(q)}`} />
    </>
  );
}
