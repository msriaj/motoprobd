import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { type SP, one } from "@/lib/flash";
import { PrintToolbar } from "@/components/PrintToolbar";
import { getSite } from "@/lib/cms";
import { PackingSlip } from "@/components/admin/PackingSlip";

export const metadata = { title: "Packing slip" };

export default async function Slip({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  await requireUser(); // pages must check on their own: a layout check can be skipped on client navigations
  const sp = await searchParams;
  const o = await db.order.findUnique({ where: { id }, include: { items: { include: { product: { select: { sku: true } } } } } });
  if (!o) notFound();
  return (
    <>
      <style>{`@page { size: A4; margin: 10mm; }`}</style>
      <PrintToolbar label="Print packing slip" auto={one(sp.print) === "1"} back={{ href: `/admin/orders/${o.id}`, label: `Order ${o.orderNo}` }} />
      <PackingSlip o={o} site={await getSite()} />
    </>
  );
}
