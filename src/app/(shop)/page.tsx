import Link from "next/link";
import { Fragment } from "react";
import { jsonLd as toJsonLd } from "@/lib/jsonld";
import { db } from "@/lib/db";
import { toNum } from "@/lib/format";
import { SITE, tk } from "@/lib/site";
import { getSite, getHome, ensureCmsDefaults, BANNER_THEMES, type SectionKey } from "@/lib/cms";
import { Banner, type Slide } from "@/components/shop/Banner";
import { ProductCard, ProductImage } from "@/components/shop/ProductCard";
import { ProductRow } from "@/components/shop/ProductRow";
import { SectionTitle, SeeAll } from "@/components/shop/bits";
import { BrandTile } from "@/components/shop/BrandLogo";
import { Icon } from "@/components/shop/icons";
import { bikeForAlias } from "@/lib/bikes";
import { bikeCounts } from "@/lib/bikeCounts";
import { catHref } from "@/lib/links";

/** Photos in public/bikes/<brand>.webp for the "Shop by bike" cards (brand -> the model shown). Other brands get the bike icon. */
const BIKE_PHOTO: Record<string, string> = {
  bajaj: "Bajaj Pulsar 150", yamaha: "Yamaha R15 V4", honda: "Honda Hornet 2.0",
  tvs: "TVS Apache RTR 160 4V", suzuki: "Suzuki Gixxer SF", hero: "Hero Splendor+",
};


/** Title, description and share image come from Admin → Website → SEO (root layout); this adds the main address. */
export const metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  await ensureCmsDefaults();
  const [site, home, banners, cats, featured, byCat, topBrands, bikeN] = await Promise.all([
    getSite(), getHome(),
    db.banner.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    db.category.findMany({ where: { products: { some: { isActive: true } } }, orderBy: { name: "asc" } }), // empty categories are hidden
    db.product.findMany({ where: { isActive: true, featured: true }, include: { category: true }, take: 12, orderBy: { updatedAt: "desc" } }),
    db.category.findMany({
      orderBy: { name: "asc" },
      include: { products: { where: { isActive: true }, include: { category: true }, take: 12, orderBy: [{ imageUrl: { sort: "asc", nulls: "last" } }, { stock: "desc" }] } },
    }),
    db.brand.findMany({ where: { featured: true, logoUrl: { not: null } }, orderBy: { sortOrder: "asc" }, take: 12 }),
    bikeCounts(),
  ]);
  /** Home "Shop by bike" chip → its bike page, or a search when there is none. */
  const bikeHref = (maker: string, word: string) => {
    const m = bikeForAlias(maker, word);
    return m && bikeN.has(m.slug) ? `/bike/${m.slug}` : `/shop?q=${encodeURIComponent(word)}`;
  };
  // Premium aftermarket: a mix across brands (one per brand in turn), in-stock and pricier parts first.
  const premiumWhere = { isActive: true, brand: { in: home.premium.brands, mode: "insensitive" as const } };
  const [premiumPool, premiumCounts] = home.premium.brands.length
    ? await Promise.all([
        db.product.findMany({ where: { ...premiumWhere, imageUrl: { not: null } }, include: { category: true }, orderBy: [{ stock: "desc" }, { salePrice: "desc" }], take: 200 }),
        db.product.groupBy({ by: ["brand"], where: premiumWhere, _count: { _all: true }, orderBy: { _count: { brand: "desc" } } }),
      ])
    : [[], []];
  const premium: typeof premiumPool = [];
  const byBrand = new Map<string, typeof premiumPool>();
  for (const p of premiumPool) byBrand.set(p.brand.toLowerCase(), [...(byBrand.get(p.brand.toLowerCase()) ?? []), p]);
  // brands in the order set in admin (the big names first)
  const brandOrder = home.premium.brands.map((b) => b.toLowerCase());
  const pos = (b: string) => { const i = brandOrder.indexOf(b.toLowerCase()); return i < 0 ? 999 : i; };
  premiumCounts.sort((a, b) => pos(a.brand) - pos(b.brand));
  const lists = [...byBrand.entries()].sort((a, b) => pos(a[0]) - pos(b[0])).map(([, l]) => l);
  for (let round = 0; premium.length < 12 && round < 12; round++)
    for (const list of lists) if (list[round] && premium.length < 12) premium.push(list[round]);
  const premiumTotal = premiumCounts.reduce((n, c) => n + c._count._all, 0);

  const TILE_ORDER = ["helmets", "engine-parts", "brake-system", "electrical", "body-lights", "wheels-suspension", "tyres-tubes", "chain-sprocket", "oil-lubricants", "accessories"];
  const SHORT: Record<string, string> = { "oil-lubricants": "Engine Oil", "wheels-suspension": "Suspension", "chain-sprocket": "Chain & Sprocket" };
  const catTiles = [
    ...[...cats].sort((a, b) => (TILE_ORDER.indexOf(a.slug) + 1 || 99) - (TILE_ORDER.indexOf(b.slug) + 1 || 99))
      .map((c) => ({ href: catHref(c.slug), icon: c.slug, label: c.name, short: SHORT[c.slug] ?? c.name })),
    { href: "/brands", icon: "badge", label: "Shop by Brand", short: "Brands" },
    { href: "/shop", icon: "all", label: "All Categories", short: "All Parts" },
  ];
  const hero = featured.find((p) => p.warrantyMonths > 0) ?? featured[0];
  const PRIORITY = ["helmets", "engine-parts", "body-lights", "electrical"];
  const rank = (slug: string) => (PRIORITY.indexOf(slug) + 1 || 99);
  const rows = byCat.filter((c) => c.products.length >= 3).sort((a, b) => rank(a.slug) - rank(b.slug)).slice(0, home.categoryRows);
  const slides: Slide[] = banners.map((b) => ({ eyebrow: b.eyebrow, title: b.title, sub: b.sub, cta: b.ctaLabel, href: b.href, bg: BANNER_THEMES[b.theme]?.cls ?? BANNER_THEMES.dark.cls, art: b.icon, image: b.imageUrl }));
  // "House 25, …, Uttara, Dhaka 1230" → street + city + postcode, so Google reads the address properly.
  const addr = site.address.match(/^(.*),\s*([^,\d]+?)\s+(\d{4})\s*$/);
  const jsonLd = {
    "@context": "https://schema.org", "@type": "AutoPartsStore", name: site.name, url: `https://${SITE.domain}`,
    address: { "@type": "PostalAddress", ...(addr ? { streetAddress: addr[1], addressLocality: addr[2], postalCode: addr[3] } : { streetAddress: site.address }), addressCountry: "BD" },
    ...(site.phone ? { telephone: site.phone } : {}),
    ...(site.logoUrl ? { logo: `https://${SITE.domain}${site.logoUrl}` } : {}),
    sameAs: [site.facebook, site.instagram, site.youtube].filter(Boolean),
  };

  // Home blocks; which ones show, and their order, is set in Admin → Website → Home sections.
  const sections: Record<SectionKey, React.ReactNode> = {
    categories: <>
      {/* Phones: compact 3-column icon grid. Tablet/desktop: GP-style two-column list. */}
      <section className="mx-auto max-w-7xl px-4 pt-10">
        <SectionTitle>Shop by Category</SectionTitle>
        <div className="grid grid-cols-3 gap-2.5 sm:hidden">
          {catTiles.map((t) => (
            <Link key={t.href} href={t.href} className="flex aspect-square flex-col items-center justify-center gap-2 rounded-md bg-[#f4f4f4] p-2 text-center active:bg-zinc-200">
              <Icon name={t.icon} className="h-8 w-8 text-zinc-800" />
              <span className="line-clamp-2 text-[12.5px] leading-tight text-zinc-800">{t.short}</span>
            </Link>
          ))}
        </div>
        <div className="hidden gap-x-6 sm:grid sm:grid-cols-2 lg:grid-cols-3">
          {/* "All Categories" is left out when it would sit alone on the last desktop row */}
          {(catTiles.length % 3 === 1 ? catTiles.filter((t) => t.icon !== "all") : catTiles).map((t) => (
            <Link key={t.href} href={t.href} className="flex items-center gap-5 border-b border-zinc-200 px-3 py-4 text-[17px] hover:bg-zinc-50">
              <Icon name={t.icon} className="h-8 w-8 text-zinc-800" />{t.label}
            </Link>
          ))}
        </div>
      </section>
      </>,
    popular: <>
      {featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14">
          <SectionTitle>{home.popularTitle}</SectionTitle>
          <ProductRow>{featured.map((p) => <div key={p.id} className="snap-start"><ProductCard p={p} /></div>)}</ProductRow>
          <SeeAll href="/shop">See all parts</SeeAll>
        </section>
      )}
      </>,
    premium: <>
      {premium.length >= 4 && (
        <section className="mx-auto mt-14 max-w-7xl px-4">
          {/* Photo banner: one line and one button; the parts below do the rest. */}
          <Link href="/premium" className="group relative block overflow-hidden rounded-xl bg-black">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/hero/premium.webp" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-[75%_center] transition duration-700 group-hover:scale-[1.03]" />
            {/* Phones: text sits bottom-left on a dark fade, clear of the parts in the photo. Larger screens: centred on the left. */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent sm:bg-gradient-to-r sm:from-black/85 sm:via-black/50" />
            <div className="relative flex h-[260px] flex-col justify-end p-5 text-white sm:h-[300px] sm:justify-center sm:px-10 md:h-[340px] md:px-12">
              <h2 className="text-2xl font-light leading-tight tracking-tight sm:max-w-md sm:text-4xl md:text-5xl">{home.premium.title}</h2>
              <span className="mt-4 inline-flex sm:mt-6 w-fit items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-medium text-zinc-900 transition group-hover:bg-red-600 group-hover:text-white">
                Shop {premiumTotal.toLocaleString("en-IN")} parts <span aria-hidden>→</span>
              </span>
            </div>
          </Link>

          {/* 2×2 on phones so all four show at once; one row of four from tablets up. */}
          <div className="mt-4 grid grid-cols-2 gap-3 md:mt-6 md:grid-cols-4 md:gap-4">
            {premium.slice(0, 4).map((p) => (
              <Link key={p.id} href={`/product/${p.slug}`} className="group min-w-0">
                <div className="overflow-hidden rounded-lg bg-[#f4f5f6] p-3 sm:p-6">
                  <div className="transition duration-500 group-hover:scale-105"><ProductImage p={p} sizes="(max-width: 768px) 45vw, 300px" /></div>
                </div>
                <div className="mt-2.5 truncate text-[10px] uppercase tracking-[0.18em] text-zinc-600 sm:text-[11px]">{p.brand.replace(/ - .*/, "")}</div>
                <h3 className="mt-0.5 line-clamp-1 text-sm text-zinc-900 sm:text-[15px]">{p.name}</h3>
                <div className="mt-1 text-sm text-zinc-700">{tk(toNum(p.salePrice))}</div>
              </Link>
            ))}
          </div>
        </section>
      )}
      </>,
    featuredPart: <>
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
      </>,
    categoryRows: <>
      {rows.map((c) => (
        <section key={c.id} className="mx-auto max-w-7xl px-4 pt-14">
          <SectionTitle>{c.name}</SectionTitle>
          <ProductRow>{c.products.map((p) => <div key={p.id} className="snap-start"><ProductCard p={p} /></div>)}</ProductRow>
          <SeeAll href={catHref(c.slug)}>See all {c.name}</SeeAll>
        </section>
      ))}
      </>,
    brands: <>
      {topBrands.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14">
          <SectionTitle>Shop by Brand</SectionTitle>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {topBrands.map((b) => <BrandTile key={b.id} b={b} />)}
          </div>
          <SeeAll href="/brands">See all brands</SeeAll>
        </section>
      )}
      </>,
    bikes: <>
      {home.bikes.length > 0 && (
      <section className="mx-auto max-w-7xl px-4 pt-14">
        <SectionTitle>Shop by Bike</SectionTitle>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {home.bikes.map((b) => (
            <div key={b.brand} className="relative rounded-sm border border-zinc-200 px-4 pb-4 pt-6 text-center">
              <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-red-100 px-3 py-0.5 text-[11px] text-red-700">{b.tag}</span>
              {BIKE_PHOTO[b.brand.toLowerCase()] ? (
                <Link href={`/bike#${b.brand.toLowerCase().replace(/\s+/g, "-")}`} className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/bikes/${b.brand.toLowerCase()}.webp`} alt={`${BIKE_PHOTO[b.brand.toLowerCase()]} parts`} width={480} height={300} loading="lazy" className="mx-auto aspect-[8/5] w-full object-contain" />
                </Link>
              ) : <Icon name="bike" className="mx-auto h-10 w-10 text-zinc-700" />}
              <div className="mt-2 text-lg">{b.brand}</div>
              <div className="mt-2 flex flex-wrap justify-center gap-1">
                {b.models.map((m) => <Link key={m} href={bikeHref(b.brand, m)} className="gp-chip hover:border-zinc-700 hover:text-zinc-900">{m}</Link>)}
              </div>
            </div>
          ))}
        </div>
      </section>
      )}
      </>,
    visit: <>
      <section id="visit" className="mx-auto mt-14 grid max-w-7xl items-center gap-6 px-4 md:grid-cols-2">
        <div>
          <SectionTitle>{home.visit.title}</SectionTitle>
          <div className="space-y-1 text-center text-zinc-600 md:text-left">
            <p>{site.address}</p><p>{site.hours}</p>{site.phone && <p><a href={`tel:${site.phone}`} className="underline">{site.phone}</a></p>}
            {home.visit.note && <p className="pt-2 text-sm">{home.visit.note}</p>}
            <p className="pt-1 text-sm"><a className="font-medium text-zinc-900 underline" target="_blank" rel="noopener" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(site.mapQuery || site.address)}`}>Get directions ↗</a></p>
          </div>
          {home.visit.map && home.visit.photos.length > 0 && <ShowroomGallery photos={home.visit.photos} name={site.name} className="mt-4" />}
        </div>
        {/* Map on tablet / desktop only: on phones it filled the screen, and "Get directions" opens the map app anyway. */}
        {home.visit.map
          ? <iframe title={`${site.name} showroom location`} className="hidden h-80 w-full border-0 md:block" loading="lazy" src={`https://www.google.com/maps?q=${encodeURIComponent(site.mapQuery || site.address)}&output=embed`} />
          : home.visit.photos.length > 0 && <ShowroomGallery photos={home.visit.photos} name={site.name} />}
      </section>
      </>,
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(jsonLd) }} />
      {slides.length > 0 && <Banner slides={slides} />}
      <h1 className="sr-only">{site.name}: motorcycle parts shop in Uttara, Dhaka</h1>
      {home.sections.filter((s) => s.on).map((s) => <Fragment key={s.key}>{sections[s.key]}</Fragment>)}
    </>
  );
}

/** Showroom photos: the first one large, the rest share a row (w800 copies on the page, full size opens on click). */
function ShowroomGallery({ photos, name, className = "" }: { photos: string[]; name: string; className?: string }) {
  const small = (u: string) => u.replace(/^\/uploads\/([\w.-]+\.webp)$/, "/uploads/w800/$1");
  const rest = photos.length - 1;
  const span = rest >= 3 ? "col-span-2" : rest === 2 ? "col-span-3" : "col-span-6";
  return (
    <div className={`grid grid-cols-6 gap-2 ${className}`}>
      {photos.map((u, i) => (
        <a key={u} href={u} target="_blank" rel="noopener" className={i === 0 ? "col-span-6" : span}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={small(u)} alt={`${name} showroom photo ${i + 1}`} loading="lazy" className={`w-full rounded-sm object-cover ${i === 0 ? "aspect-[16/9]" : "aspect-[4/3]"}`} />
        </a>
      ))}
    </div>
  );
}
