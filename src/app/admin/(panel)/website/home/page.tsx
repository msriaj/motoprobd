import Link from "next/link";
import { X } from "lucide-react";
import { requireUser, MANAGERS } from "@/lib/auth";
import { db } from "@/lib/db";
import { getHome, HOME_SECTIONS } from "@/lib/cms";
import { taka } from "@/lib/format";
import { PageHeader, Flash } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { saveHome, setFeatured, saveShowroom } from "../actions";
import { ShowroomPhotos } from "./ShowroomPhotos";
import { getSite } from "@/lib/cms";
import { FeaturedPicker } from "./FeaturedPicker";
import { WebsiteTabs } from "../tabs";

export default async function HomeSections({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  const [h, site, featured] = await Promise.all([getHome(), getSite(), db.product.findMany({ where: { featured: true }, orderBy: { updatedAt: "desc" }, take: 40 })]);
  return (
    <>
      <PageHeader title="Home sections" sub="Which blocks the home page shows, and in what order" crumbs={[{ label: "Website", href: "/admin/website" }]} />
      <WebsiteTabs active="/admin/website/home" />
      <p className="mb-4 text-sm text-zinc-600">Google title, description and share image for the home page: <Link className="font-medium text-[#0078cf] hover:underline" href="/admin/website/seo">Website → SEO</Link>.</p>
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <div className="grid gap-4 lg:grid-cols-2">
        <form action={saveHome} className="card space-y-4">
          <div>
            <h2 className="font-semibold">Sections</h2>
            <p className="text-xs text-zinc-500">Banners always come first. Number = position (1 = top).</p>
            <table className="tbl mt-2"><tbody>
              {h.sections.map((s, i) => (
                <tr key={s.key}>
                  <td className="w-16"><input className="input w-14 px-2 py-1 text-center" type="number" min={1} name={`pos_${s.key}`} defaultValue={i + 1} aria-label="Position" /></td>
                  <td>{HOME_SECTIONS[s.key]}</td>
                  <td className="w-20 text-right"><label className="inline-flex items-center gap-1.5 text-xs"><input type="checkbox" name={`on_${s.key}`} defaultChecked={s.on} /> Show</label></td>
                </tr>
              ))}
            </tbody></table>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label" htmlFor="popularTitle">&quot;Popular parts&quot; heading</label><input id="popularTitle" className="input" name="popularTitle" defaultValue={h.popularTitle} maxLength={60} /></div>
            <div><label className="label" htmlFor="categoryRows">Category rows to show</label><input id="categoryRows" className="input" type="number" min={0} max={8} name="categoryRows" defaultValue={h.categoryRows} /></div>
          </div>
          <div className="space-y-2 rounded-md border border-zinc-200 p-3">
            <div className="text-sm font-medium">Premium aftermarket</div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label" htmlFor="premiumTitle">Heading</label><input id="premiumTitle" className="input" name="premiumTitle" defaultValue={h.premium.title} maxLength={60} /></div>
              <div><label className="label" htmlFor="premiumSub">Line under it</label><input id="premiumSub" className="input" name="premiumSub" defaultValue={h.premium.sub} maxLength={160} /></div>
            </div>
            <div>
              <label className="label" htmlFor="premiumBrands">Brands</label>
              <textarea id="premiumBrands" className="input text-[13px]" rows={3} name="premiumBrands" defaultValue={h.premium.brands.join(", ")} />
              <p className="mt-1 text-xs text-zinc-500">Comma-separated, spelled as on the products. Their parts fill the row and the &quot;See all&quot; page.</p>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="bikes">Shop by bike</label>
            <textarea id="bikes" className="input font-mono text-[13px]" rows={7} name="bikes" defaultValue={h.bikes.map((b) => `${b.brand} | ${b.tag} | ${b.models.join(", ")}`).join("\n")} />
            <p className="mt-1 text-xs text-zinc-500">One bike brand per line: <code>Brand | label | model, model, model</code></p>
          </div>
          <button className="btn-dark w-full">Save home page</button>
        </form>

        <div className="space-y-4">
        <form action={saveShowroom} className="card space-y-3">
          <div>
            <h2 className="font-semibold">Visit our showroom</h2>
            <p className="text-xs text-zinc-500">Address, hours, phone and map location come from <Link href="/admin/website" className="underline">Logo &amp; shop info</Link>: {site.address} · {site.hours}</p>
          </div>
          <div><label className="label" htmlFor="visitTitle">Heading</label><input id="visitTitle" className="input" name="visitTitle" defaultValue={h.visit.title} maxLength={60} /></div>
          <div><label className="label" htmlFor="visitNote">Short note</label><textarea id="visitNote" className="input" rows={2} name="visitNote" defaultValue={h.visit.note} maxLength={200} /></div>
          <div><span className="label">Showroom photos</span><ShowroomPhotos photos={h.visit.photos} max={6} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="visitMap" defaultChecked={h.visit.map} /> Show Google map</label>
          <button className="btn-dark w-full">Save showroom section</button>
        </form>

        <div className="card">
          <h2 className="font-semibold">Popular parts ({featured.length})</h2>
          <p className="text-xs text-zinc-500">Products shown in the &quot;{h.popularTitle}&quot; row. The first one with a warranty is also used for the spotlight.</p>
          <div className="mt-3"><FeaturedPicker exclude={featured.map((p) => p.id)} /></div>
          <ul className="mt-3 divide-y divide-zinc-100">
            {featured.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2 text-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.imageUrl ? <img src={p.imageUrl} alt="" className="h-10 w-10 rounded object-contain" /> : <div className="h-10 w-10 rounded bg-zinc-100" />}
                <Link href={`/admin/products/${p.id}`} className="flex-1 truncate hover:underline">{p.brand} {p.name}{!p.isActive && " (inactive)"}</Link>
                <span className="text-xs text-zinc-500">{taka(p.salePrice)}</span>
                <form action={setFeatured.bind(null, p.id, false)}><button className="rounded p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove from popular"><X size={15} /></button></form>
              </li>
            ))}
            {!featured.length && <li className="py-3 text-sm text-zinc-500">None yet — the row is hidden until you add some.</li>}
          </ul>
        </div>
        </div>
      </div>
    </>
  );
}
