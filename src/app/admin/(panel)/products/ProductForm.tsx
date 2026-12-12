"use client";
import { useMemo, useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { SeoFields } from "@/components/admin/SeoFields";
import { autoProduct } from "@/lib/seo";

type Cat = { id: string; name: string };
type P = {
  name: string; sku: string; barcode: string | null; categoryId: string; brand: string; sizes: string; compatibleBikes: string;
  costPrice: number; salePrice: number; comparePrice: number | null; warrantyMonths: number; reorderLevel: number;
  imageUrl: string | null; description: string; isActive: boolean; featured: boolean;
  slug?: string; metaTitle?: string; metaDescription?: string;
};

const Card = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <section className="card space-y-3">
    <div><h2 className="font-semibold">{title}</h2>{hint && <p className="text-xs text-zinc-500">{hint}</p>}</div>
    {children}
  </section>
);

/** Product create/edit form. Photos are uploaded (resized on the server); cost is set only when creating. */
export function ProductForm({ action, categories, brands = [], p, siteName = "MotoPro" }: { action: (fd: FormData) => Promise<void>; categories: Cat[]; brands?: string[]; p?: P; siteName?: string }) {
  const [preview, setPreview] = useState<string | null>(p?.imageUrl ?? null);
  const [removed, setRemoved] = useState(false);
  const [drag, setDrag] = useState(false);
  const [price, setPrice] = useState<number>(p?.salePrice ?? 0);
  const [cost, setCost] = useState<number>(p?.costPrice ?? 0);
  const [mrp, setMrp] = useState<number>(p?.comparePrice ?? 0);
  const [kind, setKind] = useState<"part" | "gear">(p?.sizes ? "gear" : "part");
  const file = useRef<HTMLInputElement>(null);
  // automatic Google text, recomputed from the form as it is edited
  const autoFrom = useMemo(() => (f: HTMLFormElement) => {
    const v = (n: string) => String((f.elements.namedItem(n) as HTMLInputElement | null)?.value ?? "");
    return autoProduct({ name: v("name") || "Product name", brand: v("brand"), compatibleBikes: v("compatibleBikes"), sizes: v("sizes"), salePrice: Number(v("salePrice")) || 0 }, siteName);
  }, [siteName]);

  const pick = (f?: File | null) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) { alert("Please choose a photo (JPG, PNG, WebP)."); return; }
    if (f.size > 15 * 1024 * 1024) { alert("Photo must be under 15 MB."); return; }
    setPreview(URL.createObjectURL(f)); setRemoved(false);
  };
  const margin = price > 0 && cost > 0 ? Math.round(((price - cost) / price) * 100) : null;
  const off = mrp > price && price > 0 ? Math.round(((mrp - price) / mrp) * 100) : null;

  return (
    <form action={action} className="grid gap-4 xl:grid-cols-[1fr_280px]">
      <div className="space-y-4">
        <Card title="Basic details">
          <div><label className="label" htmlFor="pf-name">Product name *</label>
            <input id="pf-name" className="input" name="name" required minLength={2} defaultValue={p?.name} placeholder="e.g. Front Disc Brake Pad" /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="pf-cat">Category *</label>
              <select id="pf-cat" className="input" name="categoryId" required defaultValue={p?.categoryId ?? ""}>
                <option value="">— choose —</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select></div>
            <div><label className="label" htmlFor="pf-brand">Brand</label>
              <input id="pf-brand" className="input" name="brand" list="brand-list" defaultValue={p?.brand} placeholder="Start typing… (TORQ, GPX, Motul)" autoComplete="off" />
              <datalist id="brand-list">{brands.map((b) => <option key={b} value={b} />)}</datalist></div>
            <div><label className="label" htmlFor="pf-sku">SKU / part code</label>
              <input id="pf-sku" className="input font-mono uppercase" name="sku" defaultValue={p?.sku} placeholder={p ? "" : "Leave blank — made automatically"} /></div>
            <div><label className="label" htmlFor="pf-barcode">Barcode</label>
              <input id="pf-barcode" className="input font-mono" name="barcode" defaultValue={p?.barcode ?? ""} placeholder="Scan with the barcode gun or type" /></div>
          </div>
        </Card>

        <Card title="Price" hint="What the customer pays. Old price shows struck through with the % off.">
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="label" htmlFor="pf-price">Sale price (৳) *</label>
              <input id="pf-price" className="input" name="salePrice" type="number" step="0.01" min="0.01" required defaultValue={p?.salePrice || ""} onChange={(e) => setPrice(Number(e.target.value))} /></div>
            <div><label className="label" htmlFor="pf-mrp">Old price / MRP (৳)</label>
              <input id="pf-mrp" className="input" name="comparePrice" type="number" step="0.01" min="0" defaultValue={p?.comparePrice ?? ""} onChange={(e) => setMrp(Number(e.target.value))} /></div>
            {p ? (
              <div><span className="label">Cost price</span>
                <div className="input bg-zinc-50 text-zinc-600">৳{cost.toLocaleString("en-IN")}</div>
                <p className="mt-1 text-[11px] text-zinc-500">Set by Purchases (average cost)</p></div>
            ) : (
              <div><label className="label" htmlFor="pf-cost">Cost price (৳)</label>
                <input id="pf-cost" className="input" name="costPrice" type="number" step="0.01" min="0" defaultValue="" placeholder="What you paid" onChange={(e) => setCost(Number(e.target.value))} /></div>
            )}
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {margin !== null && <span className={`rounded-full px-2.5 py-1 ${margin < 10 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>Margin {margin}% · ৳{(price - cost).toLocaleString("en-IN")} per piece</span>}
            {off !== null && <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-zinc-700">Shows {off}% off</span>}
            {mrp > 0 && mrp <= price && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-700">Old price must be higher than the sale price, or it is ignored</span>}
          </div>
        </Card>

        <Card title="Fits & sizes">
          <div className="flex gap-2 text-sm">
            {([["part", "Spare part (fits bikes)"], ["gear", "Helmet / riding gear (sizes)"]] as const).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setKind(k)} className={`rounded-lg border px-3 py-1.5 ${kind === k ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 hover:bg-zinc-50"}`}>{l}</button>
            ))}
          </div>
          {kind === "gear" ? (
            <div><label className="label" htmlFor="pf-sizes">Sizes</label>
              <input id="pf-sizes" className="input" name="sizes" defaultValue={p?.sizes} placeholder="S, M, L, XL" />
              <input type="hidden" name="compatibleBikes" value={p?.compatibleBikes ?? ""} />
              <p className="mt-1 text-[11px] text-zinc-500">Comma separated. Customers must pick a size before buying.</p></div>
          ) : (
            <div><label className="label" htmlFor="pf-bikes">Compatible bikes</label>
              <input id="pf-bikes" className="input" name="compatibleBikes" defaultValue={p?.compatibleBikes} placeholder="Pulsar 150, FZS V3, Gixxer SF" />
              <input type="hidden" name="sizes" value="" />{/* switching to "spare part" removes sizes */}
              <p className="mt-1 text-[11px] text-zinc-500">Comma separated. Shown as &quot;Fits&quot; on the product page and used by search.</p></div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="pf-warranty">Warranty (months)</label>
              <input id="pf-warranty" className="input" name="warrantyMonths" type="number" min="0" defaultValue={p?.warrantyMonths ?? 0} /></div>
          </div>
        </Card>

        <Card title="Description" hint="Shown on the product page and helps Google find it.">
          <textarea className="input" rows={5} name="description" defaultValue={p?.description} placeholder="Material, what's in the box, how to fit it…" aria-label="Description" />
        </Card>

        <Card title="Google & sharing (SEO)" hint="How this product appears in Google and when its link is shared. The product photo is used as the share image.">
          <SeoFields path={p?.slug ? `/product/${p.slug}` : "/product/…"} siteName={siteName} title={p?.metaTitle ?? ""} description={p?.metaDescription ?? ""} autoFrom={autoFrom} />
        </Card>

        <Card title="Stock">
          <div className="grid gap-3 sm:grid-cols-2">
            {!p && <div><label className="label" htmlFor="pf-open">Opening stock</label>
              <input id="pf-open" className="input" name="openingStock" type="number" min="0" defaultValue={0} />
              <p className="mt-1 text-[11px] text-zinc-500">Pieces you already have. New deliveries go through Purchases.</p></div>}
            <div><label className="label" htmlFor="pf-reorder">Low-stock alert at</label>
              <input id="pf-reorder" className="input" name="reorderLevel" type="number" min="0" defaultValue={p?.reorderLevel ?? 5} /></div>
          </div>
        </Card>
      </div>

      <div className="space-y-4">
        <Card title="Photo">
          <input ref={file} type="file" name="photo" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          <input type="hidden" name="photo_remove" value={removed ? "on" : ""} />
          <button type="button" onClick={() => file.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f && file.current) { const dt = new DataTransfer(); dt.items.add(f); file.current.files = dt.files; pick(f); } }}
            className={`flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg border-2 border-dashed ${drag ? "border-zinc-900 bg-zinc-50" : "border-zinc-200 hover:border-zinc-400"}`}>
            {preview && !removed
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={preview} alt="Product photo" className="h-full w-full object-contain" />
              : <span className="flex flex-col items-center gap-2 px-4 text-center text-sm text-zinc-500"><ImagePlus size={28} />Click or drop a photo here<span className="text-[11px]">JPG, PNG, WebP or phone photo · up to 15 MB</span></span>}
          </button>
          {preview && !removed && (
            <div className="flex gap-2">
              <button type="button" className="btn-ghost flex-1" onClick={() => file.current?.click()}>Change</button>
              <button type="button" className="btn-danger" aria-label="Remove photo" onClick={() => { setRemoved(true); if (file.current) file.current.value = ""; }}><Trash2 size={15} /></button>
            </div>
          )}
          <p className="text-[11px] text-zinc-500">A square photo on a white background looks best. It is resized automatically.</p>
        </Card>

        <Card title="Visibility">
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={p?.isActive ?? true} className="mt-0.5" /><span>Active<span className="block text-[11px] text-zinc-500">Sold in the online shop and POS</span></span></label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="featured" defaultChecked={p?.featured} className="mt-0.5" /><span>Popular part<span className="block text-[11px] text-zinc-500">Shown in the home page &quot;Popular parts&quot; row</span></span></label>
        </Card>

        <div className="xl:sticky xl:top-20">
          <button className="btn-dark w-full py-2.5">{p ? "Save changes" : "Create product"}</button>
        </div>
      </div>
    </form>
  );
}
