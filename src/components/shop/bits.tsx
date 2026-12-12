import Link from "next/link";
import { SITE } from "@/lib/site";
import { jsonLd } from "@/lib/jsonld";
import { Icon } from "./icons";

export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="breadcrumb" className="mx-auto max-w-7xl px-4 py-3 text-xs text-zinc-500">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <span aria-hidden>›</span>}
            {it.href ? <Link href={it.href} className="hover:text-zinc-900">{it.label}</Link> : <span className={i === items.length - 1 ? "text-zinc-800" : ""}>{it.label}</span>}
          </li>
        ))}
      </ol>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({
        "@context": "https://schema.org", "@type": "BreadcrumbList",
        itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.label, ...(it.href ? { item: `https://${SITE.domain}${it.href}` } : {}) })),
      }) }} />
    </nav>
  );
}

export function PageTitle({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <div className="px-4 pb-6 pt-4 text-center">
      <h1 className="text-3xl font-light tracking-tight text-zinc-900 md:text-[40px]">{children}</h1>
      {sub && <p className="mt-1 text-sm text-zinc-500">{sub}</p>}
    </div>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-6 text-center text-2xl font-normal tracking-tight text-zinc-900 md:text-[28px]">{children}</h2>;
}

export function SeeAll({ href, children }: { href: string; children: React.ReactNode }) {
  return <div className="mt-6 text-center"><Link href={href} className="gp-btn-outline">{children}</Link></div>;
}

export function HelpButton({ site }: { site: { whatsapp: string; phone: string; address: string; hours: string } }) {
  const wa = site.whatsapp ? `https://wa.me/${site.whatsapp}` : null;
  const tel = site.phone ? `tel:${site.phone}` : null;
  return (
    <details className="help-fab group fixed bottom-5 right-5 z-40">
      <summary aria-label="Help" className="flex h-12 w-12 cursor-pointer list-none items-center justify-center rounded-full bg-red-600 text-white shadow-lg hover:bg-red-700">
        <Icon name="chat" />
      </summary>
      <div className="absolute bottom-14 right-0 w-64 space-y-2 rounded-md bg-white p-4 text-sm shadow-xl ring-1 ring-zinc-200">
        <div className="font-semibold">Need help choosing a part?</div>
        {wa && <a href={wa} target="_blank" rel="noopener" className="gp-btn w-full">WhatsApp us</a>}
        {tel && <a href={tel} className="gp-btn-outline w-full">Call {site.phone}</a>}
        <p className="text-xs text-zinc-500">Visit us: {site.address}<br />{site.hours}</p>
      </div>
    </details>
  );
}

export function TrustStrip() {
  const items = [
    { icon: "truck", t: "Delivery all over Bangladesh", s: "Free over TK 5,000" },
    { icon: "cash", t: "Cash on delivery", s: "Pay when you receive" },
    { icon: "shield", t: "Genuine parts", s: "Warranty on selected items" },
    { icon: "pin", t: "Showroom in Uttara", s: "Sector 15, Dhaka" },
  ];
  return (
    <div className="grid grid-cols-2 gap-px bg-zinc-200 md:grid-cols-4">
      {items.map((i) => (
        <div key={i.t} className="flex items-center gap-3 bg-white px-4 py-4">
          <Icon name={i.icon} className="h-7 w-7 shrink-0 text-red-600" />
          <div><div className="text-sm font-medium">{i.t}</div><div className="text-xs text-zinc-500">{i.s}</div></div>
        </div>
      ))}
    </div>
  );
}

/** Customer-facing order / payment status pill (storefront style; the admin uses its own Badge). */
const PILL: Record<string, [string, string]> = {
  PENDING: ["Order placed", "bg-amber-50 text-amber-800 ring-amber-200"],
  CONFIRMED: ["Confirmed", "bg-sky-50 text-sky-800 ring-sky-200"],
  SHIPPED: ["On the way", "bg-indigo-50 text-indigo-800 ring-indigo-200"],
  DELIVERED: ["Delivered", "bg-emerald-50 text-emerald-800 ring-emerald-200"],
  CANCELLED: ["Cancelled", "bg-zinc-100 text-zinc-600 ring-zinc-200"],
  RETURNED: ["Returned", "bg-zinc-100 text-zinc-600 ring-zinc-200"],
  UNPAID: ["Payment due", "bg-zinc-50 text-zinc-700 ring-zinc-200"],
  PAID: ["Paid", "bg-emerald-50 text-emerald-800 ring-emerald-200"],
  FAILED: ["Payment failed", "bg-red-50 text-red-700 ring-red-200"],
  REFUNDED: ["Refunded", "bg-zinc-100 text-zinc-600 ring-zinc-200"],
};
export function OrderStatusPill({ v }: { v: string }) {
  const [label, cls] = PILL[v] ?? [v.charAt(0) + v.slice(1).toLowerCase(), "bg-zinc-50 text-zinc-700 ring-zinc-200"];
  return <span className={`inline-block rounded-sm px-2 py-0.5 text-xs ring-1 ${cls}`}>{label}</span>;
}
