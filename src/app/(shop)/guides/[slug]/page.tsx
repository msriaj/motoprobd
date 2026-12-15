import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getSite, shareImage } from "@/lib/cms";
import { RichText } from "@/lib/richtext";
import { Breadcrumb, PageTitle } from "@/components/shop/bits";

/** One guide: /guides/<slug>. Written in Admin → Website → Pages with "Guide" ticked. */
const find = (slug: string) => db.page.findFirst({ where: { slug, published: true, isGuide: true } });

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const [g, site] = await Promise.all([find(slug), getSite()]);
  if (!g) return { title: "Page not found" };
  const title = g.metaTitle || g.title;
  const description = g.metaDescription || g.excerpt || g.body.replace(/[#*\-[\]()]/g, "").replace(/\s+/g, " ").trim().slice(0, 155);
  const image = g.ogImage || shareImage(site);
  const url = `/guides/${g.slug}`;
  return {
    title: g.metaTitle ? { absolute: g.metaTitle } : g.title,
    description, alternates: { canonical: url },
    openGraph: { title, description, url, type: "article", siteName: site.name, ...(image ? { images: [image] } : {}) },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, ...(image ? { images: [image] } : {}) },
  };
}

export default async function Guide({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await find(slug);
  if (!g) notFound();
  const more = await db.page.findMany({ where: { published: true, isGuide: true, slug: { not: g.slug } }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }], take: 3, select: { slug: true, title: true } });
  return (
    <>
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Guides", href: "/guides" }, { label: g.title }]} />
      <PageTitle>{g.title}</PageTitle>
      <article className="mx-auto max-w-3xl px-4 pb-8"><RichText source={g.body} /></article>
      {more.length > 0 && (
        <aside className="mx-auto max-w-3xl border-t border-zinc-200 px-4 py-8">
          <h2 className="mb-3 text-base font-medium text-zinc-900">More guides</h2>
          <ul className="space-y-2 text-sm">
            {more.map((m) => <li key={m.slug}><Link href={`/guides/${m.slug}`} className="text-zinc-700 underline-offset-4 hover:text-zinc-900 hover:underline">{m.title}</Link></li>)}
          </ul>
        </aside>
      )}
    </>
  );
}
