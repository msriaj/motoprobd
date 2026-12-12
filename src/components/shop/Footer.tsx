import Link from "next/link";
import { Banknote, ChevronDown, Clock, CreditCard, MapPin, Phone, RotateCcw, Truck } from "lucide-react";
import { SITE } from "@/lib/site";
import type { SiteSettings } from "@/lib/cms";
import { Logo } from "./Logo";

type Cat = { name: string; slug: string };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      {/* Phone: tap to open */}
      <details className="group border-b border-zinc-300 md:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-[15px] font-medium">
          {title}<ChevronDown size={18} className="text-zinc-500 transition group-open:rotate-180" />
        </summary>
        <div className="pb-4">{children}</div>
      </details>
      {/* Tablet / desktop: always open */}
      <div className="hidden md:block">
        <div className="mb-3 font-medium">{title}</div>
        {children}
      </div>
    </>
  );
}

export function Footer({ categories, site, pages }: { categories: Cat[]; site: SiteSettings; pages: { slug: string; title: string }[] }) {
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.mapQuery ? `${site.name}, ${site.mapQuery}` : `${site.name}, ${site.address}`)}`;
  const social = [["Facebook", site.facebook], ["Instagram", site.instagram], ["YouTube", site.youtube]].filter(([, u]) => u);
  return (
    <footer className="mt-16 bg-[#f4f4f4] text-sm text-zinc-700">
      {/* Service promises */}
      <div className="border-b border-zinc-200 bg-white">
        <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-px bg-zinc-200 md:grid-cols-4">
          {[
            [Truck, "Delivery all over BD", "Free over TK 5,000"],
            [Banknote, "Cash on delivery", "Pay when you receive"],
            [RotateCcw, "7-day exchange", "With invoice"],
            [MapPin, "Pick up in Uttara", "Sector 15 showroom"],
          ].map(([I, t, s]) => {
            const Ico = I as typeof Truck;
            return (
              <li key={t as string} className="flex items-center gap-3 bg-white px-4 py-4">
                <Ico size={22} strokeWidth={1.6} className="shrink-0 text-zinc-800" />
                <div><div className="text-[13px] font-medium text-zinc-900">{t as string}</div><div className="text-xs text-zinc-500">{s as string}</div></div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-8 md:grid md:grid-cols-4 md:gap-8 md:py-10">
        <div className="pb-4 md:pb-0">
          <div className="text-2xl font-black text-zinc-900"><Logo name={site.name} logoUrl={site.logoUrl} /></div>
          {site.tagline && <p className="mt-2 leading-relaxed text-zinc-600">{site.tagline}</p>}
          <div className="mt-4 flex gap-2">
            {site.phone && <a href={`tel:${site.phone}`} className="gp-btn-outline h-10 flex-1 gap-2 md:flex-none"><Phone size={16} /> Call us</a>}
            <a href={map} target="_blank" rel="noopener" className="gp-btn-outline h-10 flex-1 gap-2 md:flex-none"><MapPin size={16} /> Get directions</a>
          </div>
          {social.length > 0 && <div className="mt-3 flex gap-3 text-[13px]">{social.map(([l, u]) => <a key={l} href={u} target="_blank" rel="noopener" className="underline hover:text-zinc-900">{l}</a>)}</div>}
        </div>

        <Section title="Shop">
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5 md:grid-cols-1 md:gap-y-2">
            {categories.map((c) => <li key={c.slug}><Link className="hover:text-zinc-900" href={`/shop?cat=${c.slug}`}>{c.name}</Link></li>)}
            <li><Link className="hover:text-zinc-900" href="/brands">All brands</Link></li>
          </ul>
        </Section>

        <Section title="Help">
          <ul className="space-y-2.5 md:space-y-2">
            <li><Link className="hover:text-zinc-900" href="/track">Track your order</Link></li>
            <li>Delivery: Inside Dhaka TK 70 · Outside TK 130</li>
            <li>Free delivery over TK 5,000</li>
            <li>7-day exchange with invoice</li>
            {pages.map((p) => <li key={p.slug}><Link className="hover:text-zinc-900" href={`/${p.slug}`}>{p.title}</Link></li>)}
          </ul>
        </Section>

        <Section title="Showroom">
          <address className="space-y-2.5 not-italic md:space-y-2">
            <a href={map} target="_blank" rel="noopener" className="flex gap-2 hover:text-zinc-900"><MapPin size={16} className="mt-0.5 shrink-0" />{site.address}, Bangladesh</a>
            <div className="flex gap-2"><Clock size={16} className="mt-0.5 shrink-0" />{site.hours}</div>
            {site.phone && <a href={`tel:${site.phone}`} className="flex gap-2 hover:text-zinc-900"><Phone size={16} className="mt-0.5 shrink-0" />{site.phone}</a>}
            {site.email && <a href={`mailto:${site.email}`} className="block hover:text-zinc-900">{site.email}</a>}
          </address>
        </Section>
      </div>

      {/* Bottom bar: extra bottom padding on phones so the floating help button never covers it */}
      <div className="border-t border-zinc-200">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-3 px-4 pb-24 pt-5 text-xs text-zinc-500 md:flex-row md:justify-between md:pb-5">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="flex items-center gap-1"><CreditCard size={14} /> We accept</span>
            {["Cash on delivery", "bKash", "Nagad", "Visa", "Mastercard"].map((m) => (
              <span key={m} className="rounded-sm border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700">{m}</span>
            ))}
          </div>
          <div>© {new Date().getFullYear()} {site.name} · {SITE.domain}</div>
        </div>
      </div>
    </footer>
  );
}
