import Link from "next/link";
import { AREA_LABEL } from "@/lib/services/orders";
import { Printer } from "lucide-react";
import type { OrderStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { taka, dt } from "@/lib/format";
import { PageHeader, Badge, Pager, Empty } from "@/components/ui";
import { type SP, one } from "@/lib/flash";

const PER = 40;
const TABS: (OrderStatus | "")[] = ["", "PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED", "RETURNED"];

export default async function Orders({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const sp = await searchParams;
  const raw = one(sp.status) as OrderStatus;
  const status: OrderStatus | "" = TABS.includes(raw) ? raw : ""; // ignore unknown ?status= values
  const q = one(sp.q);
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const where: Prisma.OrderWhereInput = {
    ...(status ? { status } : {}),
    ...(q ? { OR: [{ orderNo: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }, { name: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const [orders, count, counts] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER, include: { _count: { select: { items: true } } } }),
    db.order.count({ where }),
    db.order.groupBy({ by: ["status"], _count: true }),
  ]);
  const cnt = Object.fromEntries(counts.map((c) => [c.status, c._count]));
  return (
    <>
      <PageHeader title="Online orders" sub="Orders from motoprobd.com"
        actions={<Link href="/admin/orders/slips?status=CONFIRMED" className="btn-dark"><Printer size={16} /> Print slips for confirmed orders</Link>} />
      <div className="mb-3 flex flex-wrap gap-1">
        {TABS.map((t) => (
          <Link key={t} href={`/admin/orders${t ? `?status=${t}` : ""}`} className={`rounded-full px-3 py-1 text-sm ${status === t ? "bg-zinc-900 text-white" : "bg-white ring-1 ring-zinc-200"}`}>
            {t || "All"}{t && cnt[t] ? ` (${cnt[t]})` : ""}
          </Link>
        ))}
      </div>
      <form className="mb-4 flex gap-2"><input type="hidden" name="status" value={status} /><input className="input max-w-xs" name="q" defaultValue={q} placeholder="Order no, phone, name" /><button className="btn-dark">Search</button></form>
      {orders.length ? (
        <div className="card overflow-x-auto p-0"><table className="tbl"><thead><tr><th>Order</th><th>Customer</th><th>Area</th><th>Items</th><th>Payment</th><th>Status</th><th className="text-right">Total</th></tr></thead><tbody>
          {orders.map((o) => (
            <tr key={o.id}><td><Link className="font-medium text-zinc-900 underline-offset-2 hover:underline" href={`/admin/orders/${o.id}`}>{o.orderNo}</Link><div className="text-xs text-zinc-500">{dt(o.createdAt)}</div></td>
              <td>{o.name}<div className="text-xs text-zinc-500">{o.phone}</div></td><td className="text-xs">{AREA_LABEL[o.area] ?? o.area}</td>
              <td>{o._count.items}</td><td><div className="text-xs">{o.paymentMethod}</div><Badge v={o.paymentStatus} /></td><td><Badge v={o.status} /></td><td className="text-right font-semibold">{taka(o.total)}</td></tr>
          ))}
        </tbody></table></div>
      ) : <Empty>No orders.</Empty>}
      <Pager total={count} per={PER} page={page} pages={Math.ceil(count / PER)} base={`/admin/orders?status=${status}&q=${encodeURIComponent(q)}`} />
    </>
  );
}
