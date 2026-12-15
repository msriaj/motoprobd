import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { ProductCard } from "@/components/shop/ProductCard";
import { Breadcrumb, PageTitle } from "@/components/shop/bits";
import { ShopPager } from "@/components/shop/ShopPager";
import { type SP, one } from "@/lib/flash";
import { getSite, shareImage } from "@/lib/cms";
import { clip } from "@/lib/seo";
import { BIKE_MODELS, MIN_PARTS, bikeBySlug, bikeWhere, shortVersion, versionsOf } from "@/lib/bikes";
import { bikeCounts } from "@/lib/bikeCounts";

const PER = 24;
export const dynamic = "force-dynamic";

export async function generateMetadata({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }): Promise<Metadata> {
  const m = bikeBySlug((await params).slug);
  if (!m) return {};
  const sp = await searchParams;
  const [site, count] = await Promise.all([getSite(), db.product.count({ where: bikeWhere(m) })]);
  const title = `${m.name} parts price in Bangladesh`;
  const description = clip(`${count}+ parts for the ${m.name}: engine, brake, body, electrical and more, with prices in Bangladesh. Buy online at ${site.name}, delivery all over BD.`, 160);
  const canonical = `/bike/${m.slug}`;
  const filtered = Boolean(one(sp.v) || one(sp.cat) || one(sp.page));
  return {
    title, description, alternates: { canonical },
    ...(filtered ? { robots: { index: false, follow: true } } : {}), // filtered views point Google at the main model page
    openGraph: { title: `${title} | ${site.name}`, description, url: canonical, images: [shareImage(site)] },
    twitter: { card: "summary_large_image", title: `${title} | ${site.name}`, description, images: [shareImage(site)] },
  };
}

export default async function BikePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const m = bikeBySlug((await params).slug);
  if (!m) notFound();
  const sp = await searchParams;
  const v = one(sp.v), cat = one(sp.cat);
  const page = Math.max(1, Number(one(sp.page)) || 1);

  const all = await db.product.findMany({ where: bikeWhere(m), select: { compatibleBikes: true, category: { select: { slug: true, name: true } } } });
  if (all.length < MIN_PARTS) notFound();
  const versions = versionsOf(m, all.map((p) => p.compatibleBikes));
  const version = versions.find((x) => x.name === v)?.name ?? "";

  const base = bikeWhere(m, version || undefined);
  const where = cat ? { AND: [base, { category: { slug: cat } }] } : base;
  const [items, count, catRows] = await Promise.all([
    db.product.findMany({
      where, include: { category: true }, skip: (page - 1) * PER, take: PER,
      orderBy: [{ imageUrl: { sort: "asc", nulls: "last" } }, { stock: "desc" }, { name: "asc" }],
    }),
    db.product.count({ where }),
    db.product.groupBy({ by: ["categoryId"], where: base, _count: { _all: true } }),
  ]);
  const catNames = new Map(all.map((p) => [p.category.slug, p.category.name]));
  const catIds = await db.category.findMany({ where: { id: { in: catRows.map((r) => r.categoryId) } }, select: { id: true, slug: true } });
  const cats = catRows.map((r) => {
    const slug = catIds.find((c) => c.id === r.categoryId)?.slug ?? "";
    return { slug, name: catNames.get(slug) ?? slug, n: r._count._all };
  }).sort((a, b) => b.n - a.n);
  const counts = await bikeCounts();
  const sameMaker = BIKE_MODELS.filter((x) => x.maker === m.maker && x.slug !== m.slug && counts.has(x.slug));

  const href = (o: { v?: string; cat?: string }) => {
    const q = new URLSearchParams();
    const vv = o.v ?? version, cc = o.cat ?? cat;
    if (vv) q.set("v", vv);
    if (cc) q.set("cat", cc);
    const s = q.toString();
    return `/bike/${m.slug}${s ? `?${s}` : ""}`;
  };
  const chip = (on: boolean) => `shrink-0 rounded-full border px-3.5 py-1.5 text-sm transition ${on ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 text-zinc-700 hover:border-zinc-700"}`;
  const listBase = href({}).replace(/\?$/, "");

  return (
    <>
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Bikes", href: "/bike" }, { label: m.maker, href: `/bike#${m.maker.toLowerCase().replace(/\s+/g, "-")}` }, { label: m.name }]} />
      <PageTitle sub={`${all.length} parts${version ? ` · showing ${count} for ${shortVersion(m, version)}` : ""}`}>{m.name} Parts</PageTitle>

      <div className="mx-auto max-w-7xl px-4">
        {versions.length > 1 && (
          <div className="mb-3">
            <div className="mb-2 text-xs uppercase tracking-wide text-zinc-500">Your version</div>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:flex-wrap">
              <Link href={href({ v: "" })} className={chip(!version)}>All</Link>
              {versions.map((x) => <Link key={x.name} href={href({ v: x.name })} className={chip(x.name === version)}>{shortVersion(m, x.name)}</Link>)}
            </div>
          </div>
        )}
        {cats.length > 1 && (
          <div className="mb-6">
            <div className="mb-2 text-xs uppercase tracking-wide text-zinc-500">Part type</div>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:flex-wrap">
              <Link href={href({ cat: "" })} className={chip(!cat)}>All</Link>
              {cats.map((c) => <Link key={c.slug} href={href({ cat: c.slug })} className={chip(c.slug === cat)}>{c.name} <span className="opacity-60">{c.n}</span></Link>)}
            </div>
          </div>
        )}

        <h2 className="sr-only">Parts for the {m.name}</h2>
        {items.length ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        ) : (
          <div className="border border-dashed border-zinc-300 p-12 text-center text-zinc-600">No parts here yet. Tap the help button and we can source it for you.</div>
        )}
        <ShopPager page={page} pages={Math.ceil(count / PER)} total={count} per={PER} base={listBase} />

        <section className="mt-14 border-t border-zinc-200 pt-8 text-sm leading-relaxed text-zinc-600">
          <h2 className="mb-2 text-base font-medium text-zinc-900">About {m.name} parts</h2>
          <p className="max-w-3xl">
            Here you find parts that fit the {m.name}{versions.length > 1 ? `, including ${versions.slice(0, 4).map((x) => x.name).join(", ")}` : ""}.
            Pick your version above to see only the parts made for it, and check the “Fits” list on each part before you order.
            Not sure which part you need? Send us your bike model and year with the help button.
          </p>
          {sameMaker.length > 0 && (
            <div className="mt-6">
              <div className="mb-2 font-medium text-zinc-900">Other {m.maker} bikes</div>
              <div className="flex flex-wrap gap-2">
                {sameMaker.map((x) => <Link key={x.slug} href={`/bike/${x.slug}`} className="rounded-full border border-zinc-300 px-3.5 py-1.5 text-zinc-700 hover:border-zinc-700">{x.name}</Link>)}
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
