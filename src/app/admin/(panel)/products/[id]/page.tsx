import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { dt, taka } from "@/lib/format";
import { PageHeader, Flash, Badge } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { ProductForm } from "../ProductForm";
import { getSite } from "@/lib/cms";
import { updateProduct, adjustStock } from "../actions";

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireUser(MANAGERS);
  const { id } = await params;
  const sp = await searchParams;
  const [p, cats, moves] = await Promise.all([
    db.product.findUnique({ where: { id } }),
    db.category.findMany({ orderBy: { name: "asc" } }),
    db.stockMovement.findMany({ where: { productId: id }, include: { user: true }, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  if (!p) notFound();
  return (
    <>
      <PageHeader title={p.name} sub={`${p.sku} · in stock: ${p.stock} · value ${taka(Number(p.costPrice) * p.stock)}`} />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2"><ProductForm siteName={(await getSite()).name} action={updateProduct.bind(null, p.id)} categories={cats.map((c) => ({ id: c.id, name: c.name }))} brands={(await db.brand.findMany({ orderBy: { name: "asc" }, select: { name: true } })).map((b) => b.name)} p={{ ...p, costPrice: Number(p.costPrice), salePrice: Number(p.salePrice), comparePrice: p.comparePrice ? Number(p.comparePrice) : null }} /></div>
        <div className="space-y-6">
          <form action={adjustStock.bind(null, p.id)} className="card space-y-3">
            <h2 className="font-semibold">Stock adjustment</h2>
            <p className="text-xs text-zinc-500">Use Purchases to receive new goods. <b>Opening stock</b> = goods you already owned before MotoPro (enter what they cost you). Remove = damage or loss (booked as a stock loss expense).</p>
            <div className="flex gap-2">
              <select className="input" name="direction"><option value="opening">+ Opening stock</option><option value="in">+ Found / recount</option><option value="out">− Damaged / lost</option></select>
              <input className="input" name="qty" type="number" min="1" placeholder="Qty" required />
            </div>
            <input className="input" name="unitCost" type="number" min="0" step="0.01" placeholder={`Cost per piece ৳ (opening only, now ${Number(p.costPrice)})`} />
            <input className="input" name="reason" placeholder="Reason (e.g. damaged, recount)" required />
            <button className="btn-dark w-full">Apply</button>
          </form>
          <div className="card">
            <h2 className="mb-2 font-semibold">Stock history</h2>
            <table className="tbl"><tbody>
              {moves.map((m) => (
                <tr key={m.id}><td><Badge v={m.type} /><div className="text-xs text-zinc-500">{dt(m.createdAt)}{m.user ? ` · ${m.user.name}` : ""}</div><div className="text-xs">{m.note}</div></td>
                  <td className={`text-right font-semibold ${m.change > 0 ? "text-emerald-600" : "text-red-600"}`}>{m.change > 0 ? "+" : ""}{m.change}</td>
                  <td className="text-right text-xs text-zinc-500">= {m.balance}</td></tr>
              ))}
            </tbody></table>
          </div>
        </div>
      </div>
    </>
  );
}
