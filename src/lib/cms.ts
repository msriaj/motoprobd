import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { SITE } from "@/lib/site";

/** Shop details and logo (Admin → Website → Logo & shop info); home + listing page SEO (Admin → Website → SEO). */
export type SiteSettings = {
  name: string; logoUrl: string; tagline: string;
  address: string; hours: string; phone: string; whatsapp: string; email: string; mapQuery: string;
  facebook: string; instagram: string; youtube: string;
  announcement: { on: boolean; text: string; href: string };
  seo: {
    title: string; description: string; ogImage: string;
    /** Fixed listing pages; blank = built-in text. */
    shopTitle: string; shopDescription: string; brandsTitle: string; brandsDescription: string;
  };
  /** Optional tracking (Admin → Website → SEO). Blank = not loaded. */
  analytics: { ga4: string; metaPixel: string; googleVerification: string };
};

/** Picture shown when a link is shared (Facebook, WhatsApp…) and the page has none of its own. */
export const shareImage = (s: Pick<SiteSettings, "seo">) => s.seo.ogImage || "/og-default.png";

export const SITE_DEFAULTS: SiteSettings = {
  name: SITE.name, logoUrl: "",
  tagline: "Genuine motorcycle parts, helmets & accessories for Bajaj, Yamaha, Honda, TVS, Suzuki, Hero and GPX.",
  address: SITE.address, hours: SITE.hours, phone: SITE.phone, whatsapp: SITE.whatsapp, email: "", mapQuery: "Sector 15, Uttara, Dhaka",
  facebook: "", instagram: "", youtube: "",
  announcement: { on: false, text: "", href: "" },
  seo: {
    title: "MotoPro — Motorcycle Parts Shop in Uttara, Dhaka",
    description: "Genuine motorcycle parts, helmets and accessories in Uttara, Dhaka. Delivery all over Bangladesh.",
    ogImage: "",
    shopTitle: "", shopDescription: "", brandsTitle: "", brandsDescription: "",
  },
  analytics: { ga4: "", metaPixel: "", googleVerification: "" },
};

/** Home page layout — edited in Admin → Website → Home sections. */
export const HOME_SECTIONS = {
  categories: "Category tiles",
  bikes: "Shop by bike",
  popular: "Popular parts (products marked Featured)",
  premium: "Premium aftermarket",
  categoryRows: "Category product rows",
  brands: "Shop by brand",
  featuredPart: "Featured part spotlight",
  visit: "Visit our showroom + map",
} as const;
/** Sections that start switched off (they can be switched on in admin). */
const HOME_OFF: SectionKey[] = ["featuredPart", "visit"];
export type SectionKey = keyof typeof HOME_SECTIONS;
export type Bike = { brand: string; tag: string; models: string[] };
/** "Visit our showroom" block; address, hours, phone and map location come from the shop info. */
export type Showroom = { title: string; note: string; photos: string[]; map: boolean };
/** "Premium aftermarket" block: performance / upgrade brands, their parts in a row, and /premium. */
export type Premium = { title: string; sub: string; brands: string[] };
export type HomeSettings = { sections: { key: SectionKey; on: boolean }[]; popularTitle: string; categoryRows: number; bikes: Bike[]; visit: Showroom; premium: Premium };

export const HOME_DEFAULTS: HomeSettings = {
  sections: (Object.keys(HOME_SECTIONS) as SectionKey[]).map((key) => ({ key, on: !HOME_OFF.includes(key) })),
  popularTitle: "Popular Parts",
  categoryRows: 4,
  premium: {
    title: "Premium Aftermarket",
    sub: "Performance upgrades from racing brands: brakes, exhausts, suspension, filters and more.",
    brands: ["Brembo", "Akrapovic", "SC Project", "RCB - Racing Boy", "Project One", "BRT - Bintang Racing Team", "Uma Racing", "Adelin",
      "Rizoma", "ProTaper", "BMC", "Domino", "Hurricane Racing Performance", "Jom Thai", "Faito", "Motowolf", "Piranha", "Pirelli"],
  },
  visit: { title: "Visit our Showroom", note: "Bring your bike model & year — we'll help you find the right part.", photos: [], map: true },
  bikes: [
    { brand: "Bajaj", tag: "Popular", models: ["Pulsar", "Discover", "Platina"] },
    { brand: "Yamaha", tag: "Popular", models: ["FZS", "R15", "MT-15"] },
    { brand: "Honda", tag: "Commuter", models: ["Hornet", "Livo", "Shine"] },
    { brand: "TVS", tag: "Sport", models: ["Apache"] },
    { brand: "Suzuki", tag: "Sport", models: ["Gixxer"] },
    { brand: "Hero", tag: "Commuter", models: ["Splendor", "HF Deluxe"] },
  ],
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
/** Stored values over defaults (one level deep), so new fields get defaults automatically. */
function merge<T extends object>(def: T, stored: unknown): T {
  if (!isObj(stored)) return def;
  const out = { ...def } as Record<string, unknown>;
  for (const k of Object.keys(def)) {
    const d = (def as Record<string, unknown>)[k], s = stored[k];
    if (s === undefined || s === null) continue;
    out[k] = isObj(d) && isObj(s) ? { ...d, ...s } : typeof s === typeof d ? s : d;
  }
  return out as T;
}

export const getSite = cache(async (): Promise<SiteSettings> => {
  const row = await db.setting.findUnique({ where: { key: "site" } });
  return merge(SITE_DEFAULTS, row?.value);
});

export const getHome = cache(async (): Promise<HomeSettings> => {
  const row = await db.setting.findUnique({ where: { key: "home" } });
  const h = merge(HOME_DEFAULTS, row?.value);
  // keep every known section exactly once
  const seen = new Set<string>();
  const sections = h.sections.filter((s) => s.key in HOME_SECTIONS && !seen.has(s.key) && seen.add(s.key));
  // a section added in an update goes after the one before it in HOME_SECTIONS (else at the end), switched on
  const keys = Object.keys(HOME_SECTIONS) as SectionKey[];
  keys.forEach((key, i) => {
    if (seen.has(key)) return;
    const after = sections.findIndex((x) => x.key === keys[i - 1]);
    sections.splice(after >= 0 ? after + 1 : sections.length, 0, { key, on: !HOME_OFF.includes(key) });
    seen.add(key);
  });
  return { ...h, sections };
});

export async function saveSetting(key: "site" | "home", value: SiteSettings | HomeSettings) {
  const v = value as unknown as Prisma.InputJsonValue;
  await db.setting.upsert({ where: { key }, create: { key, value: v }, update: { value: v } });
}

export const BANNER_THEMES: Record<string, { label: string; cls: string }> = {
  dark: { label: "Dark", cls: "bg-gradient-to-r from-zinc-900 to-zinc-700 text-white" },
  red: { label: "Red", cls: "bg-gradient-to-r from-red-700 to-red-500 text-white" },
  light: { label: "Light", cls: "bg-gradient-to-r from-sky-100 to-slate-100 text-zinc-900" },
  blue: { label: "Blue", cls: "bg-gradient-to-r from-blue-900 to-blue-600 text-white" },
};

/** Paths a CMS page may not use (they're real shop routes). */
export const RESERVED_SLUGS = ["admin", "api", "shop", "brands", "cart", "checkout", "track", "order", "product", "uploads", "products", "sitemap.xml", "robots.txt", "bike", "brand", "category", "guides", "premium"];

/** First run: the three original home slides and draft policy pages to review and publish. */
export async function ensureCmsDefaults() {
  const flag = await db.setting.findUnique({ where: { key: "cms_seeded" } });
  if (flag) return;
  await db.$transaction(async (tx) => {
    // concurrent first visits: one creates the defaults, the others wait and then see the flag
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(724001)`;
    if (await tx.setting.findUnique({ where: { key: "cms_seeded" } })) return;
    if (!(await tx.banner.count())) await tx.banner.createMany({ data: [
      { eyebrow: "Ride safe", title: "Helmets from MT, TORQ, AXXIS & ORIGINE", sub: "Full-face and modular helmets in every size — try them on at our Uttara showroom.", ctaLabel: "Shop helmets", href: "/category/helmets", theme: "dark", icon: "helmets", sortOrder: 1 },
      { eyebrow: "GPX spare parts", title: "Genuine GPX engine & body parts", sub: "Engine, electrical, lights and body panels for GPX bikes.", ctaLabel: "Shop GPX parts", href: "/brand/gpx", theme: "red", icon: "engine-parts", sortOrder: 2 },
      { eyebrow: "", title: "Delivered across Bangladesh", sub: "Inside Dhaka TK 70 · Outside TK 130 · Free over TK 5,000.", ctaLabel: "Start shopping", href: "/shop", theme: "light", icon: "bike", sortOrder: 3 },
    ] });
    if (!(await tx.page.count())) await tx.page.createMany({ data: [
      { slug: "about", title: "About MotoPro", sortOrder: 1, metaDescription: "MotoPro is a motorcycle parts and helmet shop in Uttara, Dhaka.", body: `MotoPro is a motorcycle parts and accessories shop in Uttara, Dhaka.\n\n## Visit us\n${SITE.address}\n\n${SITE.hours}` },
      { slug: "return-policy", title: "Return & exchange policy", sortOrder: 2, metaDescription: "How returns and exchanges work at MotoPro.", body: "Parts can be exchanged within 7 days with the invoice.\n\n- Items must be unused and in their original packaging.\n- Electrical parts are exchanged only if faulty.\n\nPlease review and edit this page before publishing." },
      { slug: "delivery", title: "Delivery information", sortOrder: 3, metaDescription: "Motorcycle parts delivery from MotoPro: TK 70 inside Dhaka, TK 130 outside Dhaka, and free delivery all over Bangladesh on orders over TK 5,000.", body: "- Inside Dhaka: TK 70\n- Outside Dhaka: TK 130\n- Free delivery over TK 5,000" },
      { slug: "privacy", title: "Privacy policy", sortOrder: 4, metaDescription: "How MotoPro uses your information.", body: "We use your name, phone number and address only to deliver your order and contact you about it.\n\nPlease review and edit this page before publishing." },
      { slug: "terms", title: "Terms & conditions", sortOrder: 5, metaDescription: "Terms for buying from MotoPro.", body: "Please write your terms here before publishing." },
    ], skipDuplicates: true });
    await tx.setting.create({ data: { key: "cms_seeded", value: true } });
  });
}
