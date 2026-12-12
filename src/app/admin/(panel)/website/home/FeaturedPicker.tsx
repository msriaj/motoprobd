"use client";
import { useTransition } from "react";
import { ProductPicker } from "@/components/admin/ProductPicker";
import { setFeatured } from "../actions";

/** Search and add products to the home page "Popular parts" row. */
export function FeaturedPicker({ exclude }: { exclude: string[] }) {
  const [pending, start] = useTransition();
  return (
    <div className={pending ? "pointer-events-none opacity-60" : ""}>
      <ProductPicker activeOnly show="price" exclude={exclude} placeholder="Add a product: search name, SKU, brand or bike…" onPick={(p) => start(() => setFeatured(p.id, true))} />
    </div>
  );
}
