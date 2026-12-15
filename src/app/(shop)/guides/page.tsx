import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getSite, shareImage } from "@/lib/cms";
import { Breadcrumb, PageTitle } from "@/components/shop/bits";

/** Riding and parts guides: CMS pages ticked "Guide" in Admin → Website → Pages. */
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  const title = "Motorcycle parts guides";
  const description = "Plain advice on choosing the right parts, helmets and upkeep for your bike in Bangladesh, from the MotoPro team in Uttara, Dhaka.";
  return {
    title, description, alternates: { canonical: "/guides" },
    openGraph: { title: `${title} | ${site.name}`, description, url: "/guides", images: [shareImage(site)] },
  };
}

export default async function Guides() {
  const list = await db.page.findMany({ where: { published: true, isGuide: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }], select: { slug: true, title: true, excerpt: true, body: true } });
  return (
    <>
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Guides" }]} />
      <PageTitle sub="Plain advice for choosing parts and looking after your bike">Guides</PageTitle>
      <div className="mx-auto max-w-4xl px-4 pb-10">
        {list.length ? (
          <ul className="divide-y divide-zinc-200 border-y border-zinc-200">
            {list.map((g) => (
              <li key={g.slug}>
                <Link href={`/guides/${g.slug}`} className="group block py-6">
                  <h2 className="text-lg font-medium text-zinc-900 group-hover:text-red-600">{g.title}</h2>
                  <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-zinc-600">{g.excerpt || g.body.replace(/[#*\-[\]()]/g, "").replace(/\s+/g, " ").trim().slice(0, 180)}</p>
                  <span className="mt-2 inline-block text-sm text-zinc-900 underline-offset-4 group-hover:underline">Read the guide</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-center text-zinc-600">Guides are coming soon.</p>
        )}
      </div>
    </>
  );
}
