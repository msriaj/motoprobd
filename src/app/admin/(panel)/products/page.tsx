import { Plus } from "lucide-react";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { taka, toNum } from "@/lib/format";
import { PageHeader, Pager, Empty } from "@/components/ui";
import { type SP, one } from "@/lib/flash";

const PER = 30;

export default async function Products({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  const q = one(sp.q), cat = one(sp.cat), filter = one(sp.filter);
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const where: Prisma.ProductWhereInput = {
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { contains: q, mode: "insensitive" } }, { barcode: q }, { compatibleBikes: { contains: q, mode: "insensitive" } }, { brand: { contains: q, mode: "insensitive" } }] } : {}),
    ...(cat ? { categoryId: cat } : {}),
    ...(filter === "out" ? { stock: 0 } : {}),
    ...(filter === "inactive" ? { isActive: false } : {}),
  };
  let ids: string[] | undefined;
  if (filter === "low") {
    const rows = await db.$queryRaw<{ id: string }[]>`SELECT id FROM "Product" WHERE stock <= "reorderLevel"`;
    ids = rows.map((r) => r.id);
  }
  const finalWhere = ids ? { ...where, id: { in: ids } } : where;
  const [items, count, cats] = await Promise.all([
    db.product.findMany({ where: finalWhere, include: { category: true }, orderBy: { name: "asc" }, skip: (page - 1) * PER, take: PER }),
    db.product.count({ where: finalWhere }),
    db.category.findMany({ orderBy: { name: "asc" } }),
  ]);
  const qs = new URLSearchParams({ q, cat, filter }).toString();
  return (
    <>
      <PageHeader title="Inventory" sub={`${count} products`} actions={<Link href="/admin/products/new" className="btn"><Plus size={16} /> Add product</Link>} />
      <form className="mb-4 flex flex-wrap gap-2">
        <input className="input max-w-xs" name="q" defaultValue={q} placeholder="Search name, SKU, barcode, bike…" />
        <select className="input max-w-[200px]" name="cat" defaultValue={cat}><option value="">All categories</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className="input max-w-[170px]" name="filter" defaultValue={filter}>
          <option value="">All stock</option><option value="low">Low stock</option><option value="out">Out of stock</option><option value="inactive">Inactive</option>
        </select>
        <button className="btn-dark">Filter</button>
      </form>
      {items.length ? (
        <div className="card overflow-x-auto p-0">
          <table className="tbl tbl-stack"><thead><tr><th>Product</th><th>SKU</th><th>Category</th><th className="text-right">Cost</th><th className="text-right">Price</th><th className="text-right">Margin</th><th className="text-right">Stock</th></tr></thead>
            <tbody>{items.map((p) => {
              const margin = toNum(p.salePrice) ? ((toNum(p.salePrice) - toNum(p.costPrice)) / toNum(p.salePrice)) * 100 : 0;
              return (
                <tr key={p.id} className="rowlink">
                  <td><div className="flex items-center gap-3">
                    {p.imageUrl
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={p.imageUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg border border-zinc-200 bg-white object-contain" />
                      : <span className="h-10 w-10 shrink-0 rounded-lg border border-zinc-200 bg-zinc-50" />}
                    <div><Link href={`/admin/products/${p.id}`} className="rowlink-main font-medium text-zinc-900 underline-offset-2 hover:underline">{p.name}</Link>
                    <div className="text-xs text-zinc-500">{p.brand} · {p.sizes ? `Sizes ${p.sizes}` : p.compatibleBikes}</div>{!p.isActive && <span className="text-xs text-zinc-400">inactive</span>}</div></div></td>
                  <td className="whitespace-nowrap font-mono text-xs">{p.sku}</td><td className="st-hide">{p.category.name}</td>
                  <td className="text-right" data-l="Cost">{taka(p.costPrice)}</td><td className="st-r text-right font-medium">{taka(p.salePrice)}</td>
                  <td className="text-right text-xs" data-l="Margin">{margin.toFixed(0)}%</td>
                  <td className="text-right" data-l="Stock"><span className={p.stock === 0 ? "font-bold text-red-600" : p.stock <= p.reorderLevel ? "font-semibold text-amber-600" : "font-semibold"}>{p.stock}</span></td>
                </tr>);
            })}</tbody></table>
        </div>
      ) : <Empty>No products match.</Empty>}
      <Pager total={count} per={PER} page={page} pages={Math.ceil(count / PER)} base={`/admin/products?${qs}`} />
    </>
  );
}
