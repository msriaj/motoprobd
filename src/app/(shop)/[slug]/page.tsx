import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getSite, shareImage } from "@/lib/cms";
import { RichText } from "@/lib/richtext";
import { Breadcrumb, PageTitle } from "@/components/shop/bits";

/** CMS information pages (About, policies…) — edited in Admin → Website → Pages. */
const find = (slug: string) => db.page.findFirst({ where: { slug, published: true, isGuide: false } });

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const [p, site] = await Promise.all([find(slug), getSite()]);
  if (!p) return { title: "Page not found" };
  const title = p.metaTitle || p.title;
  const description = p.metaDescription || p.body.replace(/[#*\-[\]()]/g, "").replace(/\s+/g, " ").trim().slice(0, 155);
  const image = p.ogImage || shareImage(site);
  return {
    title: p.metaTitle ? { absolute: p.metaTitle } : p.title,
    description,
    alternates: { canonical: `/${p.slug}` },
    openGraph: { title, description, url: `/${p.slug}`, type: "article", siteName: site.name, ...(image ? { images: [image] } : {}) },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, ...(image ? { images: [image] } : {}) },
  };
}

export default async function InfoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await find(slug);
  if (!p) notFound();
  return (
    <>
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: p.title }]} />
      <PageTitle>{p.title}</PageTitle>
      <article className="mx-auto max-w-3xl px-4 pb-8"><RichText source={p.body} /></article>
    </>
  );
}
