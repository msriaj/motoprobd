import { type SP } from "@/lib/flash";
import { ShopListing, shopMetadata } from "@/components/shop/ShopListing";

/** Premium aftermarket parts at a clean address: /premium (the brands are set in Admin → Website → Home). */
export async function generateMetadata({ searchParams }: { searchParams: SP }) {
  return shopMetadata({ ...(await searchParams), premium: "1" });
}

export default async function PremiumPage({ searchParams }: { searchParams: SP }) {
  return <ShopListing sp={{ ...(await searchParams), premium: "1" }} path="/premium" fixed="premium" />;
}
