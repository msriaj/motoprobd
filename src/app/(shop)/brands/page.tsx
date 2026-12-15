import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { brandCounts } from "@/lib/brands";
import { getSite, shareImage } from "@/lib/cms";
import { metaTitle } from "@/lib/seo";
import { Breadcrumb, PageTitle, SectionTitle } from "@/components/shop/bits";
import { BrandTile, brandHref } from "@/components/shop/BrandLogo";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  const autoTitle = "Shop by brand — motorcycle parts & helmet brands in Bangladesh";
  const description = site.seo.brandsDescription || "Genuine parts, oils, tyres and helmets from Yamaha, Honda, Bajaj, Suzuki, TVS, GPX, Motul, Brembo, MT, TORQ and more at MotoPro, Uttara, Dhaka.";
  const og = site.seo.brandsTitle || `${autoTitle} | ${site.name}`;
  return { title: metaTitle(site.seo.brandsTitle, autoTitle, site.name), description, alternates: { canonical: "/brands" }, openGraph: { title: og, description, url: "/brands", images: [shareImage(site)] }, twitter: { card: "summary_large_image", title: og, description, images: [shareImage(site)] } };
}
export const dynamic = "force-dynamic";

export default async function BrandsPage() {
  const [brands, counts] = await Promise.all([db.brand.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }), brandCounts()]);
  const n = (name: string) => counts.get(name.toLowerCase()) ?? 0;
  const featured = brands.filter((b) => b.featured && b.logoUrl);
  const az = [...brands].sort((a, b) => a.name.localeCompare(b.name));
  const groups = az.reduce<Record<string, typeof az>>((g, b) => {
    const k = /[a-z]/i.test(b.name[0]) ? b.name[0].toUpperCase() : "#";
    (g[k] ||= []).push(b);
    return g;
  }, {});
  return (
    <>
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Brands" }]} />
      <PageTitle sub={`${brands.length} brands · genuine stock, delivered across Bangladesh`}>Shop by Brand</PageTitle>

      <section className="mx-auto max-w-7xl px-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {featured.map((b) => <BrandTile key={b.id} b={b} count={n(b.name)} />)}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-14">
        <SectionTitle>All Brands A–Z</SectionTitle>
        <nav aria-label="Jump to letter" className="mb-6 flex flex-wrap justify-center gap-1">
          {Object.keys(groups).map((k) => <a key={k} href={`#l-${k}`} className="grid h-8 w-8 place-items-center rounded-sm bg-[#f5f5f5] text-sm hover:bg-zinc-200">{k}</a>)}
        </nav>
        <div className="space-y-6">
          {Object.entries(groups).map(([k, list]) => (
            <div key={k} id={`l-${k}`} className="grid scroll-mt-32 grid-cols-[40px_1fr] gap-4 border-t border-zinc-200 pt-4">
              <div className="text-2xl font-light text-zinc-400">{k}</div>
              <div className="flex flex-wrap gap-2">
                {list.map((b) => {
                  const c = n(b.name);
                  return (
                    <Link key={b.id} href={brandHref(b.name)} className={`rounded-full border px-4 py-1.5 text-sm transition ${c ? "border-zinc-300 text-zinc-900 hover:border-zinc-700" : "border-zinc-200 text-zinc-400 hover:border-zinc-400"}`}>
                      {b.name}{c > 0 && <span className="ml-1 text-xs text-zinc-500">({c})</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
