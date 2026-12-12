import { requireUser, MANAGERS } from "@/lib/auth";
import { getSite } from "@/lib/cms";
import { PageHeader, Flash } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { saveSiteSettings } from "./actions";
import { ImageInput } from "./ImageInput";
import { WebsiteTabs } from "./tabs";

export default async function WebsiteSettings({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  const s = await getSite();
  const F = ({ n, l, v, ph, max }: { n: string; l: string; v: string; ph?: string; max?: number }) => (
    <div><label className="label" htmlFor={n}>{l}</label><input id={n} className="input" name={n} defaultValue={v} placeholder={ph} maxLength={max} /></div>
  );
  return (
    <>
      <PageHeader title="Website" sub="What customers see on motoprobd.com — changes go live as soon as you save" />
      <WebsiteTabs active="/admin/website" />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <form action={saveSiteSettings} className="grid gap-4 lg:grid-cols-2">
        <div className="card space-y-3">
          <h2 className="font-semibold">Logo & name</h2>
          <F n="name" l="Shop name" v={s.name} max={60} />
          <ImageInput name="logoUrl" label="Logo" value={s.logoUrl} hint="PNG/WebP with a transparent background works best, about 400×100 px. Without a logo the red/black text logo is shown." />
          <div><label className="label" htmlFor="tagline">Short description (footer)</label><textarea id="tagline" className="input" rows={2} name="tagline" defaultValue={s.tagline} maxLength={300} /></div>
        </div>

        <div className="card space-y-3">
          <h2 className="font-semibold">Contact & showroom</h2>
          <F n="address" l="Address" v={s.address} />
          <F n="hours" l="Opening hours" v={s.hours} ph="Sat–Thu, 10:00 AM – 9:00 PM" />
          <div className="grid grid-cols-2 gap-3">
            <F n="phone" l="Phone" v={s.phone} ph="01XXXXXXXXX" />
            <F n="whatsapp" l="WhatsApp" v={s.whatsapp} ph="8801XXXXXXXXX" />
          </div>
          <F n="email" l="Email" v={s.email} ph="hello@motoprobd.com" />
          <F n="mapQuery" l="Google Maps search (for the map and directions)" v={s.mapQuery} />
        </div>

        <div className="card space-y-3">
          <h2 className="font-semibold">Announcement bar</h2>
          <p className="text-xs text-zinc-500">A thin strip above the header, e.g. &quot;Eid offer: free delivery this week&quot;.</p>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="announcementOn" defaultChecked={s.announcement.on} /> Show announcement</label>
          <F n="announcementText" l="Text" v={s.announcement.text} max={160} />
          <F n="announcementHref" l="Link (optional)" v={s.announcement.href} ph="/shop?cat=helmets" />
          <h2 className="pt-2 font-semibold">Social links</h2>
          <F n="facebook" l="Facebook page" v={s.facebook} ph="https://facebook.com/…" />
          <F n="instagram" l="Instagram" v={s.instagram} ph="https://instagram.com/…" />
          <F n="youtube" l="YouTube" v={s.youtube} ph="https://youtube.com/@…" />
        </div>

        <div className="card space-y-3">
          <h2 className="font-semibold">Search & sharing (home page)</h2>
          <p className="text-xs text-zinc-500">Shown in Google results and when the site is shared on Facebook or WhatsApp.</p>
          <div><label className="label" htmlFor="seoTitle">Title <span className="font-normal text-zinc-400">(up to 60–70 characters)</span></label><input id="seoTitle" className="input" name="seoTitle" defaultValue={s.seo.title} maxLength={70} /></div>
          <div><label className="label" htmlFor="seoDescription">Description <span className="font-normal text-zinc-400">(about 150 characters)</span></label><textarea id="seoDescription" className="input" rows={3} name="seoDescription" defaultValue={s.seo.description} maxLength={170} /></div>
          <ImageInput name="ogImage" label="Share image" value={s.seo.ogImage} hint="1200×630 px. Used when a link to the site is shared." />
        </div>

        <div className="lg:col-span-2"><button className="btn-dark w-full md:w-auto">Save changes</button></div>
      </form>
    </>
  );
}
