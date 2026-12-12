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
import { Breadcrumb, PageTitle, SectionTitle, SeeAll } from "@/components/shop/bits";
import { BrandTile } from "@/components/shop/BrandLogo";
import { Icon } from "@/components/shop/icons";


export default async function Home() {
  await ensureCmsDefaults();
  const [site, home, banners, cats, featured, byCat, topBrands] = await Promise.all([
    getSite(), getHome(),
    db.banner.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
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
  const rows = byCat.filter((c) => c.products.length >= 3).sort((a, b) => rank(a.slug) - rank(b.slug)).slice(0, home.categoryRows);
  const slides: Slide[] = banners.map((b) => ({ eyebrow: b.eyebrow, title: b.title, sub: b.sub, cta: b.ctaLabel, href: b.href, bg: BANNER_THEMES[b.theme]?.cls ?? BANNER_THEMES.dark.cls, art: b.icon, image: b.imageUrl }));
  const jsonLd = {
    "@context": "https://schema.org", "@type": "AutoPartsStore", name: site.name, url: `https://${SITE.domain}`,
    address: { "@type": "PostalAddress", streetAddress: site.address, addressCountry: "BD" },
    ...(site.phone ? { telephone: site.phone } : {}),
    ...(site.logoUrl ? { logo: `https://${SITE.domain}${site.logoUrl}` } : {}),
    sameAs: [site.facebook, site.instagram, site.youtube].filter(Boolean),
  };

  // Home blocks; which ones show, and their order, is set in Admin → Website → Home sections.
  const sections: Record<SectionKey, React.ReactNode> = {
    categories: <>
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
          <SeeAll href={`/shop?cat=${c.slug}`}>See all {c.name}</SeeAll>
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
              <Icon name="bike" className="mx-auto h-10 w-10 text-zinc-700" />
              <div className="mt-2 text-lg">{b.brand}</div>
              <div className="mt-2 flex flex-wrap justify-center gap-1">
                {b.models.map((m) => <Link key={m} href={`/shop?q=${encodeURIComponent(m)}`} className="gp-chip hover:border-zinc-700 hover:text-zinc-900">{m}</Link>)}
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
        {home.visit.map
          ? <iframe title={`${site.name} showroom location`} className="h-64 w-full border-0 md:h-80" loading="lazy" src={`https://www.google.com/maps?q=${encodeURIComponent(site.mapQuery || site.address)}&output=embed`} />
          : home.visit.photos.length > 0 && <ShowroomGallery photos={home.visit.photos} name={site.name} />}
      </section>
      </>,
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(jsonLd) }} />
      {slides.length > 0 && <Banner slides={slides} />}
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Shop" }]} />
      <PageTitle>Shop</PageTitle>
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
