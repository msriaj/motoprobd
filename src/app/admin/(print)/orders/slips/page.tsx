import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { type SP, one } from "@/lib/flash";
import { PrintToolbar } from "@/components/PrintToolbar";
import { getSite } from "@/lib/cms";
import { PackingSlip } from "@/components/admin/PackingSlip";
import type { OrderStatus } from "@prisma/client";

export const metadata = { title: "Packing slips" };
const ALLOWED: OrderStatus[] = ["PENDING", "CONFIRMED", "SHIPPED"];

/** Batch print: one packing slip per page for every order in a status (default: CONFIRMED = ready to pack). */
export default async function Slips({ searchParams }: { searchParams: SP }) {
  await requireUser(); // pages must check on their own: a layout check can be skipped on client navigations
  const sp = await searchParams;
  const status = (ALLOWED.includes(one(sp.status) as OrderStatus) ? one(sp.status) : "CONFIRMED") as OrderStatus;
  const site = await getSite();
  const orders = await db.order.findMany({
    where: { status }, orderBy: { createdAt: "asc" }, take: 100,
    include: { items: { include: { product: { select: { sku: true } } } } },
  });
  return (
    <>
      <style>{`@page { size: A4; margin: 10mm; } @media print { .slip-page + .slip-page { break-before: page; } }`}</style>
      <PrintToolbar label={`Print ${orders.length} slip${orders.length === 1 ? "" : "s"}`} back={{ href: `/admin/orders?status=${status}`, label: "Orders" }}
        links={ALLOWED.filter((s) => s !== status).map((s) => ({ href: `/admin/orders/slips?status=${s}`, label: `${s.charAt(0)}${s.slice(1).toLowerCase()} orders` }))} />
      {orders.length === 0
        ? <p className="no-print mx-auto max-w-3xl rounded-xl bg-white p-10 text-center text-sm text-zinc-500">No {status.toLowerCase()} orders to print.</p>
        : <div className="space-y-6 print:space-y-0">{orders.map((o) => <PackingSlip key={o.id} o={o} site={site} />)}</div>}
    </>
  );
}
