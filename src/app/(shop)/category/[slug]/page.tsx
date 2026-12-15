import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { type SP } from "@/lib/flash";
import { ShopListing, shopMetadata } from "@/components/shop/ShopListing";
import { catHref } from "@/lib/links";

/** Category page at a clean address: /category/<slug>. Same listing and filters as /shop. */
type P = { params: Promise<{ slug: string }>; searchParams: SP };
const find = (slug: string) => db.category.findUnique({ where: { slug }, select: { slug: true } });

export async function generateMetadata({ params, searchParams }: P) {
  const { slug } = await params;
  if (!(await find(slug))) return { title: "Page not found" };
  return shopMetadata({ ...(await searchParams), cat: slug });
}

export default async function CategoryPage({ params, searchParams }: P) {
  const { slug } = await params;
  const c = await find(slug);
  if (!c) notFound();
  return <ShopListing sp={{ ...(await searchParams), cat: c.slug }} path={catHref(c.slug)} fixed="cat" />;
}
