import { permanentRedirect } from "next/navigation";
import { type SP, one } from "@/lib/flash";
import { ShopListing, shopMetadata } from "@/components/shop/ShopListing";
import { brandByName } from "@/lib/brands";
import { brandHref, catHref } from "@/lib/links";

export async function generateMetadata({ searchParams }: { searchParams: SP }) {
  return shopMetadata(await searchParams);
}

/** Moves a lone category, brand or premium filter to its clean address, keeping the other filters. */
async function cleanAddress(sp: Awaited<SP>) {
  const cat = one(sp.cat), brand = one(sp.brand), premium = one(sp.premium) === "1";
  const rest = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (k === "cat" || k === "brand" || k === "premium" || !one(v) ? [] : [[k, one(v)]])));
  const tail = rest.size ? `?${rest}` : "";
  if (premium) return cat || brand ? null : `/premium${tail}`;
  if (Boolean(cat) === Boolean(brand)) return null;
  if (cat) return catHref(cat) + tail;
  const b = await brandByName(brand);
  return b ? brandHref(b.name) + tail : null;
}

export default async function Shop({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const to = await cleanAddress(sp);
  if (to) permanentRedirect(to);
  return <ShopListing sp={sp} />;
}
