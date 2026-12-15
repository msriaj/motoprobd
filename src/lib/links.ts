import { slugify } from "@/lib/format";

/** Clean storefront links. Category and brand pages live at their own addresses (not /shop?cat=…). */
export const catHref = (slug: string) => `/category/${slug}`;
export const brandHref = (name: string) => `/brand/${slugify(name)}`;
