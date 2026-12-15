import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { type SP } from "@/lib/flash";
import { ShopListing, shopMetadata } from "@/components/shop/ShopListing";
import { brandHref } from "@/lib/links";
import { slugify } from "@/lib/format";

/** Brand page at a clean address: /brand/<slug>. Same listing and filters as /shop. */
type P = { params: Promise<{ slug: string }>; searchParams: SP };
async function find(slug: string) {
  const b = await db.brand.findUnique({ where: { slug }, select: { name: true } });
  if (b) return b;
  // A brand typed on products but not yet added under Brands still gets its page.
  const names = await db.product.findMany({ where: { isActive: true, brand: { not: "" } }, distinct: ["brand"], select: { brand: true } });
  const hit = names.find((n) => slugify(n.brand) === slug);
  return hit ? { name: hit.brand } : null;
}

export async function generateMetadata({ params, searchParams }: P) {
  const b = await find((await params).slug);
  if (!b) return { title: "Page not found" };
  return shopMetadata({ ...(await searchParams), brand: b.name });
}

export default async function BrandPage({ params, searchParams }: P) {
  const b = await find((await params).slug);
  if (!b) notFound();
  return <ShopListing sp={{ ...(await searchParams), brand: b.name }} path={brandHref(b.name)} fixed="brand" />;
}
