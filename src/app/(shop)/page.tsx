import Link from "next/link";
import { jsonLd as toJsonLd } from "@/lib/jsonld";
import { db } from "@/lib/db";
import { toNum } from "@/lib/format";
import { SITE, tk } from "@/lib/site";
import { Banner, type Slide } from "@/components/shop/Banner";
import { ProductCard, ProductImage } from "@/components/shop/ProductCard";
import { ProductRow } from "@/components/shop/ProductRow";
import { Breadcrumb, PageTitle, SectionTitle, SeeAll } from "@/components/shop/bits";
import { BrandTile } from "@/components/shop/BrandLogo";
import { Icon } from "@/components/shop/icons";


// Keep these in line with what is actually in stock/catalogue (they link to category pages).
const SLIDES: Slide[] = [
  { eyebrow: "Ride safe", title: "Helmets from MT, TORQ, AXXIS & ORIGINE", sub: "Full-face and modular helmets in every size — try them on at our Uttara showroom.", cta: "Shop helmets", href: "/shop?cat=helmets", bg: "bg-gradient-to-r from-zinc-900 to-zinc-700 text-white", art: "helmets" },
  { eyebrow: "GPX spare parts", title: "Genuine GPX engine & body parts", sub: "Engine, electrical, lights and body panels for GPX bikes.", cta: "Shop GPX parts", href: "/shop?brand=GPX", bg: "bg-gradient-to-r from-red-700 to-red-500 text-white", art: "engine-parts" },
  { eyebrow: "Cash on delivery", title: "Parts delivered all over Bangladesh", sub: "Inside Dhaka TK 70 · Outside TK 130 · Free over TK 5,000.", cta: "Start shopping", href: "/shop", bg: "bg-gradient-to-r from-sky-100 to-slate-100 text-zinc-900", art: "bike" },
];

const BIKES = [
  { brand: "Bajaj", tag: "Popular", models: ["Pulsar", "Discover", "Platina"] },
  { brand: "Yamaha", tag: "Popular", models: ["FZS", "R15", "MT-15"] },
  { brand: "Honda", tag: "Commuter", models: ["Hornet", "Livo", "Shine"] },
  { brand: "TVS", tag: "Sport", models: ["Apache"] },
  { brand: "Suzuki", tag: "Sport", models: ["Gixxer"] },
  { brand: "Hero", tag: "Commuter", models: ["Splendor", "HF Deluxe"] },
];

export default async function Home() {
  const [cats, featured, byCat, topBrands] = await Promise.all([
    db.category.findMany({ where: { products: { some: { isActive: true } } }, orderBy: { name: "asc" } }), // empty categories are hidden
    db.product.findMany({ where: { isActive: true, featured: true }, include: { category: true }, take: 12, orderBy: { updatedAt: "desc" } }),
    db.category.findMany({
      orderBy: { name: "asc" },
      include: { products: { where: { isActive: true }, include: { category: true }, take: 12, orderBy: [{ imageUrl: { sort: "asc", nulls: "last" } }, { stock: "desc" }] } },
    }),
    db.brand.findMany({ where: { featured: true, logoUrl: { not: null } }, orderBy: { sortOrder: "asc" }, take: 12 }),
  ]);
  const TILE_ORDER = ["helmets", "engine-parts", "brake-system", "electrical", "body-lights", "wheels-suspension", "tyres-tubes", "chain-sprocket", "oil-lubricants", "accessories"];
  const SHORT: Record<string, string> = { "oil-lubricants": "Engine Oil", "wheels-suspension": "Suspension", "chain-sprocket": "Chain & Sprocket" };
  const catTiles = [
    ...[...cats].sort((a, b) => (TILE_ORDER.indexOf(a.slug) + 1 || 99) - (TILE_ORDER.indexOf(b.slug) + 1 || 99))
      .map((c) => ({ href: `/shop?cat=${c.slug}`, icon: c.slug, label: c.name, short: SHORT[c.slug] ?? c.name })),
    { href: "/brands", icon: "badge", label: "Shop by Brand", short: "Brands" },
    { href: "/shop", icon: "all", label: "All Categories", short: "All Parts" },
  ];
  const hero = featured.find((p) => p.warrantyMonths > 0) ?? featured[0];
  const PRIORITY = ["helmets", "engine-parts", "body-lights", "electrical"];
  const rank = (slug: string) => (PRIORITY.indexOf(slug) + 1 || 99);
  const rows = byCat.filter((c) => c.products.length >= 3).sort((a, b) => rank(a.slug) - rank(b.slug)).slice(0, 4);
  const jsonLd = {
    "@context": "https://schema.org", "@type": "AutoPartsStore", name: "MotoPro", url: `https://${SITE.domain}`,
    address: { "@type": "PostalAddress", streetAddress: "House 25, Road 09, Sector 15", addressLocality: "Uttara, Dhaka", postalCode: "1230", addressCountry: "BD" },
    openingHours: "Sa-Th 10:00-21:00",
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(jsonLd) }} />
      <Banner slides={SLIDES} />
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Shop" }]} />
      <PageTitle>Shop</PageTitle>

      {/* Phones: compact 3-column icon grid. Tablet/desktop: GP-style two-column list. */}
      <section className="mx-auto max-w-7xl px-4">
        <div className="grid grid-cols-3 gap-2.5 sm:hidden">
          {catTiles.map((t) => (
            <Link key={t.href} href={t.href} className="flex aspect-square flex-col items-center justify-center gap-2 rounded-md bg-[#f4f4f4] p-2 text-center active:bg-zinc-200">
              <Icon name={t.icon} className="h-8 w-8 text-zinc-800" />
              <span className="line-clamp-2 text-[12.5px] leading-tight text-zinc-800">{t.short}</span>
            </Link>
          ))}
        </div>
        <div className="hidden gap-x-6 sm:grid sm:grid-cols-2">
          {catTiles.map((t) => (
            <Link key={t.href} href={t.href} className="flex items-center gap-5 border-b border-zinc-200 px-3 py-4 text-[17px] hover:bg-zinc-50">
              <Icon name={t.icon} className="h-8 w-8 text-zinc-800" />{t.label}
            </Link>
          ))}
        </div>
      </section>

      {featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14">
          <SectionTitle>Popular Parts</SectionTitle>
          <ProductRow>{featured.map((p) => <div key={p.id} className="snap-start"><ProductCard p={p} /></div>)}</ProductRow>
          <SeeAll href="/shop">See all parts</SeeAll>
        </section>
      )}

      {hero && (
        <section className="mt-14 bg-[#e9eef1]">
          <div className="mx-auto grid max-w-6xl items-center gap-8 px-6 py-12 md:grid-cols-2">
            <div className="mx-auto w-full max-w-sm"><ProductImage p={hero} sizes="(max-width: 640px) 80vw, 384px" priority /></div>
            <div>
              <div className="text-zinc-500">Featured Part</div>
              <h3 className="mt-2 text-2xl text-zinc-900">{hero.brand} {hero.name}</h3>
              <p className="mt-1 text-sm text-zinc-600">Fits {hero.compatibleBikes}</p>
              <p className="mt-3 text-lg">{tk(toNum(hero.salePrice))}</p>
              <Link href={`/product/${hero.slug}`} className="gp-btn mt-6">View Details</Link>
            </div>
          </div>
        </section>
      )}

      {rows.map((c) => (
        <section key={c.id} className="mx-auto max-w-7xl px-4 pt-14">
          <SectionTitle>{c.name}</SectionTitle>
          <ProductRow>{c.products.map((p) => <div key={p.id} className="snap-start"><ProductCard p={p} /></div>)}</ProductRow>
          <SeeAll href={`/shop?cat=${c.slug}`}>See all {c.name}</SeeAll>
        </section>
      ))}

      {topBrands.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14">
          <SectionTitle>Shop by Brand</SectionTitle>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {topBrands.map((b) => <BrandTile key={b.id} b={b} />)}
          </div>
          <SeeAll href="/brands">See all brands</SeeAll>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-4 pt-14">
        <SectionTitle>Shop by Bike</SectionTitle>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {BIKES.map((b) => (
            <div key={b.brand} className="relative rounded-sm border border-zinc-200 px-4 pb-4 pt-6 text-center">
              <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-red-100 px-3 py-0.5 text-[11px] text-red-700">{b.tag}</span>
              <Icon name="bike" className="mx-auto h-10 w-10 text-zinc-700" />
              <div className="mt-2 text-lg">{b.brand}</div>
              <div className="mt-2 flex flex-wrap justify-center gap-1">
                {b.models.map((m) => <Link key={m} href={`/shop?q=${encodeURIComponent(m)}`} className="gp-chip hover:border-zinc-700 hover:text-zinc-900">{m}</Link>)}
              </div>
            </div>
          ))}
        </div>
      </section>


      <section id="visit" className="mx-auto mt-14 grid max-w-7xl items-center gap-6 px-4 md:grid-cols-2">
        <div>
          <SectionTitle>Visit our Showroom</SectionTitle>
          <div className="space-y-1 text-center text-zinc-600 md:text-left">
            <p>{SITE.address}</p><p>{SITE.hours}</p>
            <p className="pt-2 text-sm">Bring your bike model & year — we&apos;ll help you find the right part.</p>
          </div>
        </div>
        <iframe title="MotoPro showroom location" className="h-64 w-full border-0" loading="lazy" src="https://www.google.com/maps?q=Sector+15,+Uttara,+Dhaka&output=embed" />
      </section>
    </>
  );
}
