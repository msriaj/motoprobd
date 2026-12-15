import { type SP } from "@/lib/flash";
import { BikeListing, bikeMetadata } from "@/components/shop/BikeListing";

/** One part type for one bike model, e.g. /bike/bajaj-pulsar-150/brake-parts. */
export const dynamic = "force-dynamic";
type P = { params: Promise<{ slug: string; cat: string }>; searchParams: SP };

export async function generateMetadata({ params, searchParams }: P) {
  const { slug, cat } = await params;
  return bikeMetadata(slug, cat, await searchParams);
}

export default async function BikeCategoryPage({ params, searchParams }: P) {
  const { slug, cat } = await params;
  return <BikeListing slug={slug} catSlug={cat} sp={await searchParams} />;
}
