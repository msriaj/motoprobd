import Link from "next/link";
import type { Metadata } from "next";
import { Breadcrumb, PageTitle } from "@/components/shop/bits";
import { getSite, shareImage } from "@/lib/cms";
import { BIKE_MODELS, MAKERS } from "@/lib/bikes";
import { bikeCounts } from "@/lib/bikeCounts";

export const dynamic = "force-dynamic";

/** Photos in public/bikes/<maker>.webp (same as the home page "Shop by bike" cards). */
const PHOTO = new Set(["bajaj", "yamaha", "honda", "tvs", "suzuki", "hero"]);

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  const title = "Shop parts by bike model in Bangladesh";
  const description = "Find parts for your bike: Yamaha R15, MT-15, FZ-S, Suzuki Gixxer, GSX-R150, Bajaj Pulsar, Honda CBR, TVS Apache, GPX Demon, Royal Enfield and more, with prices in Bangladesh.";
  return {
    title, description, alternates: { canonical: "/bike" },
    openGraph: { title: `${title} | ${site.name}`, description, url: "/bike", images: [shareImage(site)] },
    twitter: { card: "summary_large_image", title: `${title} | ${site.name}`, description, images: [shareImage(site)] },
  };
}

export default async function BikesPage() {
  const counts = await bikeCounts();
  const makers = MAKERS.map((mk) => ({ mk, models: BIKE_MODELS.filter((m) => m.maker === mk && counts.has(m.slug)) }))
    .filter((g) => g.models.length)
    .sort((a, b) => b.models.reduce((n, m) => n + counts.get(m.slug)!, 0) - a.models.reduce((n, m) => n + counts.get(m.slug)!, 0));
  const total = makers.reduce((n, g) => n + g.models.length, 0);
  return (
    <>
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Bikes" }]} />
      <PageTitle sub={`${total} bike models · pick yours to see the parts that fit`}>Shop by Bike</PageTitle>
      <div className="mx-auto max-w-7xl px-4">
        <nav aria-label="Jump to maker" className="no-scrollbar -mx-4 mb-8 flex gap-2 overflow-x-auto px-4 sm:flex-wrap sm:justify-center">
          {makers.map(({ mk }) => <a key={mk} href={`#${mk.toLowerCase().replace(/\s+/g, "-")}`} className="shrink-0 rounded-full border border-zinc-300 px-4 py-1.5 text-sm hover:border-zinc-700">{mk}</a>)}
        </nav>
        <div className="space-y-10">
          {makers.map(({ mk, models }) => (
            <section key={mk} id={mk.toLowerCase().replace(/\s+/g, "-")} className="scroll-mt-32 border-t border-zinc-200 pt-6">
              <div className="mb-4 flex items-center gap-4">
                {PHOTO.has(mk.toLowerCase()) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/bikes/${mk.toLowerCase()}.webp`} alt="" width={96} height={60} loading="lazy" className="h-12 w-20 object-contain" />
                )}
                <h2 className="text-2xl font-light tracking-tight text-zinc-900">{mk}</h2>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {models.map((m) => (
                  <Link key={m.slug} href={`/bike/${m.slug}`} className="flex items-center justify-between rounded-sm bg-[#f4f4f4] px-4 py-3.5 hover:bg-zinc-200">
                    <span className="text-[15px] text-zinc-900">{m.name}</span>
                    <span className="text-sm text-zinc-500">{counts.get(m.slug)} parts →</span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
