import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { getSite } from "@/lib/cms";
import { toNum } from "@/lib/format";
import { autoBrand, autoCategory, autoProduct } from "@/lib/seo";
import { PageHeader, Flash } from "@/components/ui";
import { SeoFields } from "@/components/admin/SeoFields";
import { type SP, one } from "@/lib/flash";
import { saveSeo, saveSeoHome } from "../actions";
import { ImageInput } from "../ImageInput";
import { WebsiteTabs } from "../tabs";
import { catHref, brandHref } from "@/lib/links";

const PER = 25;
const TABS = [["home", "Home & listing pages"], ["categories", "Categories"], ["brands", "Brands"], ["products", "Products"]] as const;

export default async function SeoPage({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  const tab = (TABS.find(([k]) => k === one(sp.tab))?.[0] ?? "home") as (typeof TABS)[number][0];
  const q = one(sp.q).trim(), missing = one(sp.missing) === "1", page = Math.max(1, Number(one(sp.page)) || 1);
  const site = await getSite();
  const ret = `/admin/website/seo?${new URLSearchParams({ tab, q, ...(missing ? { missing: "1" } : {}), page: String(page) })}`;

  const Row = ({ kind, id, name, sub, path, title, description, auto, edit }: {
    kind: string; id: string; name: string; sub: string; path: string; title: string; description: string; auto: { title: string; description: string }; edit?: string;
  }) => (
    <form action={saveSeo} className="card space-y-2">
      <input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={id} /><input type="hidden" name="return" value={ret} />
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{name}</span><span className="text-xs text-zinc-500">{sub}</span>
        <span className={`rounded-full px-2 py-0.5 text-[11px] ${title || description ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-500"}`}>{title || description ? "Custom" : "Automatic"}</span>
        <span className="ml-auto flex gap-3 text-xs">
          <a href={path} target="_blank" className="text-zinc-500 hover:underline">View ↗</a>
          {edit && <Link href={edit} className="text-zinc-500 hover:underline">Edit item</Link>}
        </span>
      </div>
      <SeoFields compact path={path} siteName={site.name} title={title} description={description} auto={auto} />
      <div className="flex justify-end"><button className="btn-dark py-1.5">Save</button></div>
    </form>
  );

  const Search = ({ ph }: { ph: string }) => (
    <form className="card flex flex-wrap items-center gap-2">
      <input type="hidden" name="tab" value={tab} />
      <input className="input max-w-sm" name="q" defaultValue={q} placeholder={ph} />
      <label className="flex items-center gap-1.5 text-sm text-zinc-600"><input type="checkbox" name="missing" value="1" defaultChecked={missing} /> Only without custom SEO</label>
      <button className="btn-ghost">Filter</button>
    </form>
  );
  const custom = { OR: [{ metaTitle: "" }, { metaDescription: "" }] };

  let body: React.ReactNode;
  if (tab === "home") {
    const s = site.seo;
    body = (
      <form action={saveSeoHome} className="grid gap-4 lg:grid-cols-2">
        <section className="card space-y-3 lg:col-span-2">
          <div><h2 className="font-semibold">Home page</h2><p className="text-xs text-zinc-500">Also the default for any page without its own text, and the image shown when a link is shared on Facebook or WhatsApp.</p></div>
          <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
            <SeoFields path="/" siteName={site.name} title={s.title} description={s.description} names={{ title: "seoTitle", description: "seoDescription" }} />
            <ImageInput name="ogImage" label="Share image" value={s.ogImage} hint="1200×630 px. Used for every page that has no picture of its own." />
          </div>
        </section>
        <section className="card space-y-3">
          <h2 className="font-semibold">All parts page <span className="font-normal text-zinc-500">/shop</span></h2>
          <SeoFields path="/shop" siteName={site.name} title={s.shopTitle} description={s.shopDescription} names={{ title: "shopTitle", description: "shopDescription" }}
            auto={{ title: "Shop motorcycle parts online", description: "Browse genuine motorcycle parts, helmets and accessories with prices in Bangladesh. Delivery all over BD." }} />
        </section>
        <section className="card space-y-3">
          <h2 className="font-semibold">Brands page <span className="font-normal text-zinc-500">/brands</span></h2>
          <SeoFields path="/brands" siteName={site.name} title={s.brandsTitle} description={s.brandsDescription} names={{ title: "brandsTitle", description: "brandsDescription" }}
            auto={{ title: "Shop by brand — motorcycle parts & helmet brands in Bangladesh", description: "Genuine parts, oils, tyres and helmets from Yamaha, Honda, Bajaj, Suzuki, TVS, GPX, Motul, Brembo, MT, TORQ and more at MotoPro, Uttara, Dhaka." }} />
        </section>
        <section className="card space-y-3 lg:col-span-2">
          <div><h2 className="font-semibold">Analytics &amp; tracking</h2>
            <p className="text-xs text-zinc-500">Paste the IDs from your Google and Facebook accounts. Leave blank to turn one off. Tracks page views, product views, add to cart, checkout started, orders and searches (shop pages only, never the admin).</p></div>
          <div className="grid gap-4 lg:grid-cols-3">
            <label className="block text-sm"><span className="label">Google Analytics 4 measurement ID</span>
              <input className="input font-mono" name="ga4" defaultValue={site.analytics.ga4} placeholder="G-XXXXXXXXXX" />
              <span className="mt-1 block text-xs text-zinc-500">analytics.google.com → Admin → Data streams → Web</span></label>
            <label className="block text-sm"><span className="label">Meta (Facebook) Pixel ID</span>
              <input className="input font-mono" name="metaPixel" defaultValue={site.analytics.metaPixel} placeholder="123456789012345" inputMode="numeric" />
              <span className="mt-1 block text-xs text-zinc-500">Meta Events Manager → Data sources → your Pixel</span></label>
            <label className="block text-sm"><span className="label">Google Search Console verification</span>
              <input className="input font-mono" name="googleVerification" defaultValue={site.analytics.googleVerification} placeholder="code from the HTML tag method" />
              <span className="mt-1 block text-xs text-zinc-500">search.google.com/search-console → add motoprobd.com → HTML tag</span></label>
          </div>
        </section>
        <div className="lg:col-span-2"><button className="btn-dark">Save</button>
          <span className="ml-3 text-xs text-zinc-500">Info pages (About, Delivery…) have their SEO in <Link href="/admin/website/pages" className="underline">Pages</Link>.</span></div>
      </form>
    );
  } else if (tab === "categories") {
    const where: Prisma.CategoryWhereInput = { ...(q ? { name: { contains: q, mode: "insensitive" } } : {}), ...(missing ? custom : {}) };
    const cats = await db.category.findMany({ where, orderBy: { name: "asc" }, include: { _count: { select: { products: true } } } });
    body = <div className="space-y-3"><Search ph="Search categories…" />
      {cats.map((c) => <Row key={c.id} kind="category" id={c.id} name={c.name} sub={`${c._count.products} products`} path={catHref(c.slug)} title={c.metaTitle} description={c.metaDescription} auto={autoCategory(c, site.name)} />)}
      {!cats.length && <p className="card text-sm text-zinc-500">Nothing found.</p>}</div>;
  } else if (tab === "brands") {
    const where: Prisma.BrandWhereInput = { ...(q ? { name: { contains: q, mode: "insensitive" } } : {}), ...(missing ? custom : {}) };
    const [list, count] = await Promise.all([db.brand.findMany({ where, orderBy: [{ featured: "desc" }, { name: "asc" }], skip: (page - 1) * PER, take: PER }), db.brand.count({ where })]);
    body = <div className="space-y-3"><Search ph="Search brands…" />
      {list.map((b) => <Row key={b.id} kind="brand" id={b.id} name={b.name} sub={b.featured ? "Featured" : ""} path={brandHref(b.name)} title={b.metaTitle} description={b.metaDescription} auto={autoBrand(b, site.name)} />)}
      {!list.length && <p className="card text-sm text-zinc-500">Nothing found.</p>}
      <Pager page={page} count={count} base={ret} /></div>;
  } else {
    const words = q.split(/\s+/).filter(Boolean).slice(0, 5);
    const where: Prisma.ProductWhereInput = {
      ...(missing ? custom : {}),
      AND: words.map((w) => ({ OR: [{ name: { contains: w, mode: "insensitive" } }, { sku: { contains: w, mode: "insensitive" } }, { brand: { contains: w, mode: "insensitive" } }] })),
    };
    const [list, count] = await Promise.all([db.product.findMany({ where, orderBy: [{ isActive: "desc" }, { name: "asc" }], skip: (page - 1) * PER, take: PER }), db.product.count({ where })]);
    body = <div className="space-y-3"><Search ph="Search products by name, SKU or brand…" />
      {list.map((p) => <Row key={p.id} kind="product" id={p.id} name={p.name} sub={`${p.sku}${p.isActive ? "" : " · inactive"}`} path={`/product/${p.slug}`} edit={`/admin/products/${p.id}`}
        title={p.metaTitle} description={p.metaDescription} auto={autoProduct({ ...p, salePrice: toNum(p.salePrice) }, site.name)} />)}
      {!list.length && <p className="card text-sm text-zinc-500">Nothing found.</p>}
      <Pager page={page} count={count} base={ret} /></div>;
  }

  return (
    <>
      <PageHeader title="SEO" sub="How your pages appear in Google and when shared. Blank fields use good automatic text." crumbs={[{ label: "Website", href: "/admin/website" }]} />
      <WebsiteTabs active="/admin/website/seo" />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <nav className="mb-4 flex flex-wrap gap-1 border-b border-zinc-200 text-sm">
        {TABS.map(([k, l]) => <Link key={k} href={`/admin/website/seo?tab=${k}`} className={`-mb-px border-b-2 px-3 py-2 ${tab === k ? "border-zinc-900 font-semibold text-zinc-900" : "border-transparent text-zinc-500 hover:text-zinc-800"}`}>{l}</Link>)}
      </nav>
      {body}
    </>
  );
}

function Pager({ page, count, base }: { page: number; count: number; base: string }) {
  const pages = Math.ceil(count / PER);
  if (pages <= 1) return <p className="text-xs text-zinc-500">{count} total</p>;
  const href = (n: number) => base.replace(/page=\d+/, `page=${n}`);
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-zinc-500">{count} total · page {page} of {pages}</span>
      <span className="flex gap-2">
        {page > 1 && <Link className="btn-ghost py-1" href={href(page - 1)}>← Previous</Link>}
        {page < pages && <Link className="btn-ghost py-1" href={href(page + 1)}>Next →</Link>}
      </span>
    </div>
  );
}
