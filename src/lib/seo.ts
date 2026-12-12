/**
 * Automatic Google titles/descriptions, used when a category, brand or product has no custom SEO.
 * Shared by the shop pages and the admin previews so both always show the same text.
 * Auto titles get " | <shop name>" added by the root layout; custom titles are used exactly as typed.
 */
export const clip = (s: string, n: number) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…";
};

export const TITLE_MAX = 70;
export const DESC_MAX = 170;

export function autoCategory(c: { name: string }, shop = "MotoPro") {
  return {
    title: `${c.name} — motorcycle parts price in Bangladesh`,
    description: clip(`Buy ${c.name.toLowerCase()} online at ${shop}. Genuine stock, best price in Bangladesh, cash on delivery all over BD or pick up from our Uttara, Dhaka showroom.`, 160),
  };
}

export function autoBrand(b: { name: string }, shop = "MotoPro") {
  return {
    title: `${b.name} parts & accessories price in Bangladesh`,
    description: clip(`Genuine ${b.name} motorcycle parts and accessories at ${shop}, Uttara, Dhaka. Best price in BD with cash on delivery all over Bangladesh.`, 160),
  };
}

export function autoProduct(p: { name: string; brand: string; compatibleBikes: string; sizes?: string; salePrice: number }, shop = "MotoPro") {
  const fits = p.sizes ? `Sizes ${p.sizes}` : p.compatibleBikes ? `Fits ${p.compatibleBikes}` : "";
  return {
    // don't repeat the brand when the name already starts with it ("TORQ TORQ EVO…")
    title: `${p.brand && !p.name.toLowerCase().startsWith(p.brand.toLowerCase()) ? `${p.brand} ` : ""}${p.name} price in Bangladesh`.trim(),
    description: clip(`${p.name}${fits ? `. ${fits}` : ""}. Price TK ${Math.round(p.salePrice).toLocaleString("en-IN")}. Buy online with cash on delivery or visit ${shop}, Uttara, Dhaka.`, 160),
  };
}

/** Next.js metadata title: a custom title is used as-is; an automatic one goes through the "%s | Shop" template. */
export const metaTitle = (custom: string, auto: string) => (custom.trim() ? { absolute: custom.trim() } : auto);
