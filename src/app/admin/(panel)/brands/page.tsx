/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Plus, Star, Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { brandCounts } from "@/lib/brands";
import { PageHeader, Flash, Empty } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { saveBrand, deleteBrand } from "./actions";

export default async function Brands({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  const q = one(sp.q).trim();
  const [brands, counts] = await Promise.all([
    db.brand.findMany({ where: q ? { name: { contains: q, mode: "insensitive" } } : {}, orderBy: [{ featured: "desc" }, { sortOrder: "asc" }, { name: "asc" }] }),
    brandCounts(),
  ]);
  return (
    <>
      <PageHeader title="Brands" sub={`${brands.length} brands · featured brands with a logo show on the shop home page`} />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <div className="mb-4 grid items-start gap-4 lg:grid-cols-[1fr_360px]">
        <form className="card flex gap-2"><input className="input" name="q" defaultValue={q} placeholder="Search brands…" /><button className="btn-ghost">Search</button></form>
        <form action={saveBrand} className="card flex flex-wrap gap-2">
          <input className="input flex-1" name="name" placeholder="New brand name" required />
          <input className="input" name="logoUrl" placeholder="Logo: /brands/name.svg or https://…" />
          <button className="btn-dark"><Plus size={16} /> Add brand</button>
        </form>
      </div>
      {brands.length === 0 ? <Empty>No brands found.</Empty> : (
        <div className="card overflow-x-auto p-0">
          <table className="tbl">
            <thead><tr><th>Logo</th><th>Brand</th><th className="text-right">Products</th><th>Edit</th><th /></tr></thead>
            <tbody>
              {brands.map((b) => {
                const n = counts.get(b.name.toLowerCase()) ?? 0;
                return (
                  <tr key={b.id}>
                    <td><div className="flex h-10 w-20 items-center justify-center rounded-lg border border-zinc-200 bg-white p-1">
                      {b.logoUrl ? <img src={b.logoUrl} alt="" className="max-h-8 max-w-full object-contain" /> : <span className="text-[10px] text-zinc-400">No logo</span>}
                    </div></td>
                    <td><Link href={`/admin/products?q=${encodeURIComponent(b.name)}`} className="font-medium text-zinc-900 underline-offset-2 hover:underline">{b.name}</Link>
                      {b.featured && <div className="mt-0.5 flex items-center gap-1 text-xs text-amber-600"><Star size={12} fill="currentColor" /> Featured</div>}</td>
                    <td className="text-right tabular-nums">{n}</td>
                    <td>
                      <form action={saveBrand} className="flex flex-wrap items-center gap-2">
                        <input type="hidden" name="id" value={b.id} />
                        <input className="input w-36 py-1" name="name" defaultValue={b.name} aria-label="Name" />
                        <input className="input w-56 py-1" name="logoUrl" defaultValue={b.logoUrl ?? ""} placeholder="Logo path or URL" aria-label="Logo" />
                        <input className="input w-16 py-1" name="sortOrder" type="number" defaultValue={b.sortOrder} aria-label="Order" title="Order (lower shows first)" />
                        <label className="flex items-center gap-1.5 text-xs text-zinc-600"><input type="checkbox" name="featured" defaultChecked={b.featured} /> Featured</label>
                        <button className="btn-ghost py-1">Save</button>
                      </form>
                    </td>
                    <td>{n === 0 && <form action={deleteBrand}><input type="hidden" name="id" value={b.id} /><button className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-red-600" aria-label={`Delete ${b.name}`}><Trash2 size={16} /></button></form>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
