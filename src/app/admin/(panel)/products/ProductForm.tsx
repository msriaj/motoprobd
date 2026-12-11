import type { Category, Product } from "@prisma/client";
import { toNum } from "@/lib/format";

export function ProductForm({ action, categories, brands = [], p }: { action: (fd: FormData) => Promise<void>; categories: Category[]; brands?: string[]; p?: Product }) {
  return (
    <form action={action} className="card grid gap-4 md:grid-cols-2">
      <div className="md:col-span-2"><label className="label">Product name *</label><input className="input" name="name" required defaultValue={p?.name} placeholder="e.g. Front Disc Brake Pad" /></div>
      <div><label className="label">SKU *</label><input className="input font-mono" name="sku" required defaultValue={p?.sku} placeholder="BRK-010" /></div>
      <div><label className="label">Barcode</label><input className="input font-mono" name="barcode" defaultValue={p?.barcode ?? ""} placeholder="Scan or type" /></div>
      <div><label className="label">Category *</label>
        <select className="input" name="categoryId" required defaultValue={p?.categoryId}>
          <option value="">— choose —</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select></div>
      <div><label className="label">Brand</label><input className="input" name="brand" list="brand-list" defaultValue={p?.brand} placeholder="Bajaj, Yamaha, Motul…" autoComplete="off" /><datalist id="brand-list">{brands.map((b) => <option key={b} value={b} />)}</datalist></div>
      <div className="md:col-span-2"><label className="label">Sizes (comma separated, for helmets/riding gear — leave empty for parts)</label><input className="input" name="sizes" defaultValue={p?.sizes} placeholder="M, L, XL" /></div>
      <div className="md:col-span-2"><label className="label">Compatible bikes</label><input className="input" name="compatibleBikes" defaultValue={p?.compatibleBikes} placeholder="Pulsar 150, FZS V3, Gixxer SF" /></div>
      <div><label className="label">Cost price (৳)</label><input className="input" name="costPrice" type="number" step="0.01" min="0" required defaultValue={p ? toNum(p.costPrice) : ""} /></div>
      <div><label className="label">Sale price (৳) *</label><input className="input" name="salePrice" type="number" step="0.01" min="0" required defaultValue={p ? toNum(p.salePrice) : ""} /></div>
      <div><label className="label">Old price / MRP (৳) — shown struck-through</label><input className="input" name="comparePrice" type="number" step="0.01" min="0" defaultValue={p?.comparePrice ? toNum(p.comparePrice) : ""} /></div>
      <div><label className="label">Warranty (months, 0 = none)</label><input className="input" name="warrantyMonths" type="number" min="0" defaultValue={p?.warrantyMonths ?? 0} /></div>
      <div><label className="label">Reorder level (low-stock alert)</label><input className="input" name="reorderLevel" type="number" min="0" defaultValue={p?.reorderLevel ?? 5} /></div>
      {!p && <div><label className="label">Opening stock</label><input className="input" name="openingStock" type="number" min="0" defaultValue={0} /></div>}
      <div className={p ? "" : "md:col-span-2"}><label className="label">Image URL</label><input className="input" name="imageUrl" defaultValue={p?.imageUrl ?? ""} placeholder="https://…" /></div>
      <div className="md:col-span-2"><label className="label">Description (shown in shop, helps SEO)</label><textarea className="input" rows={3} name="description" defaultValue={p?.description} /></div>
      <div className="flex gap-6 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={p?.isActive ?? true} /> Active (sell in shop & POS)</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="featured" defaultChecked={p?.featured} /> Featured on homepage</label>
      </div>
      <div className="md:col-span-2"><button className="btn">{p ? "Save changes" : "Create product"}</button></div>
    </form>
  );
}
