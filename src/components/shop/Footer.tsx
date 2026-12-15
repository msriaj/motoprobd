import Link from "next/link";
import { Clock, MapPin, Phone } from "lucide-react";
import { SITE } from "@/lib/site";
import type { SiteSettings } from "@/lib/cms";
import { Logo } from "./Logo";
import { catHref } from "@/lib/links";

type Cat = { name: string; slug: string };

/** A footer column: always open. On phones the columns stack, separated by a line. */
function Section({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
  return (
    <div id={id} className="scroll-mt-24 border-t border-zinc-300 py-5 md:border-0 md:py-0">
      <div className="mb-3 text-[15px] font-medium text-zinc-900 md:text-sm">{title}</div>
      {children}
    </div>
  );
}

export function Footer({ categories, site, pages }: { categories: Cat[]; site: SiteSettings; pages: { slug: string; title: string }[] }) {
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.mapQuery ? `${site.name}, ${site.mapQuery}` : `${site.name}, ${site.address}`)}`;
  const social = [["Facebook", site.facebook], ["Instagram", site.instagram], ["YouTube", site.youtube]].filter(([, u]) => u);
  return (
    <footer className="mt-16 bg-[#f4f4f4] text-sm text-zinc-700">
      <div className="mx-auto grid max-w-7xl gap-x-12 px-4 pt-8 md:grid-cols-[1.3fr_1fr] md:py-10">
        <div className="pb-4 md:pb-0">
          <div className="text-2xl font-black text-zinc-900"><Logo name={site.name} logoUrl={site.logoUrl} /></div>
          {site.tagline && <p className="mt-2 max-w-md leading-relaxed text-zinc-600">{site.tagline}</p>}
          <div className="mt-4 flex gap-2">
            {site.phone && <a href={`tel:${site.phone}`} className="gp-btn-outline h-10 flex-1 gap-2 md:flex-none"><Phone size={16} /> Call us</a>}
            <a href={map} target="_blank" rel="noopener" className="gp-btn-outline h-10 flex-1 gap-2 md:flex-none"><MapPin size={16} /> Get directions</a>
          </div>
          {social.length > 0 && <div className="mt-3 flex gap-3 text-[13px]">{social.map(([l, u]) => <a key={l} href={u} target="_blank" rel="noopener" className="underline hover:text-zinc-900">{l}</a>)}</div>}
        </div>

        {/* Help and showroom in one short column */}
        <Section title="Help & showroom" id="contact">
          <ul className="space-y-2">
            <li><Link className="hover:text-zinc-900" href="/track">Track your order</Link></li>
            <li className="text-zinc-600">Delivery TK 70 in Dhaka, TK 130 outside · free over TK 5,000</li>
            <li><a href={map} target="_blank" rel="noopener" className="flex gap-2 hover:text-zinc-900"><MapPin size={16} className="mt-0.5 shrink-0" />{site.address}</a></li>
            <li className="flex gap-2"><Clock size={16} className="mt-0.5 shrink-0" />{site.hours}</li>
            {site.phone && <li><a href={`tel:${site.phone}`} className="flex gap-2 hover:text-zinc-900"><Phone size={16} className="mt-0.5 shrink-0" />{site.phone}</a></li>}
            {site.email && <li><a href={`mailto:${site.email}`} className="hover:text-zinc-900">{site.email}</a></li>}
          </ul>
          {pages.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
              {pages.map((p) => <Link key={p.slug} className="underline-offset-2 hover:text-zinc-900 hover:underline" href={`/${p.slug}`}>{p.title}</Link>)}
            </div>
          )}
        </Section>
      </div>

      {/* Shop categories: their own row, spread across columns */}
      <div className="border-t border-zinc-200">
        <div className="mx-auto max-w-7xl px-4 py-6">
          <div className="mb-3 text-[15px] font-medium text-zinc-900 md:text-sm">Shop</div>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3 md:grid-cols-5">
            {categories.map((c) => <li key={c.slug}><Link className="hover:text-zinc-900" href={catHref(c.slug)}>{c.name}</Link></li>)}
            <li><Link className="font-medium hover:text-zinc-900" href="/brands">All brands</Link></li>
          </ul>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-zinc-200">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-3 px-4 py-5 text-xs text-zinc-600">
          <div>© {new Date().getFullYear()} {site.name} · {SITE.domain}</div>
        </div>
      </div>
    </footer>
  );
}
