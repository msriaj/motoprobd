import { permanentRedirect } from "next/navigation";
import { type SP, one } from "@/lib/flash";
import { BikeListing, bikeMetadata, bikePath } from "@/components/shop/BikeListing";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ slug: string }>; searchParams: SP };

export async function generateMetadata({ params, searchParams }: P) {
  return bikeMetadata((await params).slug, undefined, await searchParams);
}

export default async function BikePage({ params, searchParams }: P) {
  const { slug } = await params;
  const sp = await searchParams;
  const cat = one(sp.cat);
  // Old ?cat= links move to the part type's own page.
  if (cat) permanentRedirect(bikePath(slug, cat) + (one(sp.v) ? `?${new URLSearchParams({ v: one(sp.v) })}` : ""));
  return <BikeListing slug={slug} sp={sp} />;
}
