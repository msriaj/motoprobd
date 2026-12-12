import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { requireUser, MANAGERS } from "@/lib/auth";
import { db } from "@/lib/db";
import { ensureCmsDefaults, BANNER_THEMES } from "@/lib/cms";
import { PageHeader, Flash } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { saveBanner, moveBanner, deleteBanner } from "../actions";
import { ImageInput } from "../ImageInput";
import { WebsiteTabs } from "../tabs";

const ICONS = ["helmets", "engine-parts", "brake-system", "electrical", "body-lights", "wheels-suspension", "chain-sprocket", "tyres-tubes", "oil-lubricants", "accessories", "bike", "badge"];
type B = Awaited<ReturnType<typeof db.banner.findMany>>[number];

function BannerForm({ b }: { b?: B }) {
  return (
    <form action={saveBanner} className="grid gap-3 md:grid-cols-2">
      {b && <input type="hidden" name="id" value={b.id} />}
      <div className="space-y-2">
        <input className="input" name="eyebrow" defaultValue={b?.eyebrow} placeholder="Small text above (e.g. Ride safe)" maxLength={40} />
        <input className="input" name="title" defaultValue={b?.title} placeholder="Big title *" required maxLength={120} />
        <textarea className="input" rows={2} name="sub" defaultValue={b?.sub} placeholder="Short line under the title" maxLength={200} />
        <div className="grid grid-cols-2 gap-2">
          <input className="input" name="ctaLabel" defaultValue={b?.ctaLabel ?? "Shop now"} placeholder="Button text" maxLength={30} />
          <input className="input" name="href" defaultValue={b?.href ?? "/shop"} placeholder="Button link (/shop?cat=helmets)" />
        </div>
      </div>
      <div className="space-y-2">
        <ImageInput name="imageUrl" label="Picture (right side)" value={b?.imageUrl} hint="Product photo or cut-out, PNG/WebP. Without a picture the icon below is shown." />
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-zinc-500">Colour<select className="input" name="theme" defaultValue={b?.theme ?? "dark"}>{Object.entries(BANNER_THEMES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</select></label>
          <label className="text-xs text-zinc-500">Icon<select className="input" name="icon" defaultValue={b?.icon ?? "bike"}>{ICONS.map((i) => <option key={i}>{i}</option>)}</select></label>
        </div>
        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={b?.active ?? true} /> Show on website</label>
          <button className="btn-dark">{b ? "Save" : "Add banner"}</button>
        </div>
      </div>
    </form>
  );
}

export default async function Banners({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  await ensureCmsDefaults();
  const sp = await searchParams;
  const list = await db.banner.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  return (
    <>
      <PageHeader title="Home banners" sub="The sliding banners at the top of the home page" crumbs={[{ label: "Website", href: "/admin/website" }]} />
      <WebsiteTabs active="/admin/website/banners" />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <div className="space-y-4">
        {list.map((b, i) => (
          <div key={b.id} className={`card ${b.active ? "" : "opacity-60"}`}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className={`flex-1 truncate rounded-md px-3 py-1.5 text-sm font-semibold ${BANNER_THEMES[b.theme]?.cls ?? ""}`}>{i + 1}. {b.title}{!b.active && " (hidden)"}</div>
              <form action={moveBanner.bind(null, b.id, -1)}><button className="btn-ghost px-2" aria-label="Move up" disabled={i === 0}><ArrowUp size={15} /></button></form>
              <form action={moveBanner.bind(null, b.id, 1)}><button className="btn-ghost px-2" aria-label="Move down" disabled={i === list.length - 1}><ArrowDown size={15} /></button></form>
              <form action={deleteBanner.bind(null, b.id)}><button className="btn-danger px-2" aria-label="Delete banner"><Trash2 size={15} /></button></form>
            </div>
            <BannerForm b={b} />
          </div>
        ))}
        <div className="card border-dashed">
          <h2 className="mb-3 font-semibold">New banner</h2>
          <BannerForm />
        </div>
      </div>
    </>
  );
}
