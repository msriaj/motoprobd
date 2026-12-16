import { Plus } from "lucide-react";
import { jsonLd as toJsonLd } from "@/lib/jsonld";
import Link from "next/link";
import { brandByName } from "@/lib/brands";
import { brandHref } from "@/components/shop/BrandLogo";
import { Fits } from "@/components/shop/Fits";
import { bikeForName } from "@/lib/bikes";
import { bikeCounts } from "@/lib/bikeCounts";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { cache } from "react";
import { db } from "@/lib/db";
import { toNum } from "@/lib/format";
import { SITE, tk } from "@/lib/site";
import { getSite, shareImage } from "@/lib/cms";
import { autoProduct, metaTitle } from "@/lib/seo";
import { ProductCard, ProductImage, Price, WarrantyBadge } from "@/components/shop/ProductCard";
import { ProductRow } from "@/components/shop/ProductRow";
import { AddToCart } from "@/components/shop/cart";
import { TrackView } from "@/components/shop/Analytics";
import { thumb } from "@/lib/services/productSearch";
import { Breadcrumb, SectionTitle } from "@/components/shop/bits";
import { catHref } from "@/lib/links";
import { DELIVERY, FREE_DELIVERY_OVER } from "@/lib/services/orders";

const getProduct = cache((slug: string) => db.product.findFirst({ where: { slug, isActive: true }, include: { category: true } }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const [p, site] = await Promise.all([getProduct((await params).slug), getSite()]);
  if (!p) return {};
  const auto = autoProduct({ ...p, salePrice: toNum(p.salePrice) }, site.name);
  const description = p.metaDescription || auto.description;
  const ogTitle = p.metaTitle || `${auto.title} | ${site.name}`;
  const images = [{ url: p.imageUrl || shareImage(site), alt: p.name }];
  return {
    title: metaTitle(p.metaTitle, auto.title, site.name), description,
    alternates: { canonical: `/product/${p.slug}` },
    openGraph: { type: "website", title: ogTitle, description, url: `/product/${p.slug}`, images },
    twitter: { card: "summary_large_image", title: ogTitle, description, images: images.map((i) => i.url) },
  };
}

const faq = (site: { address: string; hours: string }) => [
  ["How fast is delivery?", "Inside Dhaka usually 1–2 days (TK 70). Outside Dhaka 2–4 days (TK 130). Free delivery on orders over TK 5,000."],
  ["Will this part fit my bike?", "Check the “Fits” box above. Not sure? Tap the help button or visit our showroom with your bike model and year."],
  ["What is the exchange policy?", "Unused parts in original packaging can be exchanged within 7 days with the invoice. Electrical parts are exchanged only if faulty."],
  ["Can I pick up from the showroom?", `Yes — ${site.address}, ${site.hours}.`],
];

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getProduct((await params).slug);
  if (!p) notFound();
  const [brand, site] = await Promise.all([brandByName(p.brand), getSite()]);
  const related = await db.product.findMany({ where: { categoryId: p.categoryId, isActive: true, id: { not: p.id } }, include: { category: true }, take: 8 });
  const price = toNum(p.salePrice), compare = p.comparePrice ? toNum(p.comparePrice) : null;
  const fits = p.sizes ? [] : p.compatibleBikes.split(",").map((s) => s.trim()).filter(Boolean);
  const bikeN = await bikeCounts();
  const fitLinks = fits.map((f) => { const m = bikeForName(f); return m && bikeN.has(m.slug) ? `/bike/${m.slug}?v=${encodeURIComponent(f)}` : null; });
  const specs: [string, string][] = [
    ["Brand", p.brand || "—"], ["Category", p.category.name], ["Part code (SKU)", p.sku],
    [p.sizes ? "Available sizes" : "Compatible bikes", p.sizes || p.compatibleBikes || "—"], ...(p.warrantyMonths ? [["Warranty", `${p.warrantyMonths} months`] as [string, string]] : []),
    ["Availability", p.stock > 0 ? (p.stock <= 5 ? `Only ${p.stock} left` : "In stock") : "On request"],
  ];
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Product", name: p.name, sku: p.sku, ...(p.brand ? { brand: { "@type": "Brand", name: p.brand } } : {}),
    description: p.description, category: p.category.name, url: `https://${SITE.domain}/product/${p.slug}`,
    ...(p.imageUrl ? { image: [p.imageUrl.startsWith("http") ? p.imageUrl : `https://${SITE.domain}${p.imageUrl}`] } : {}),
    ...(fits.length ? { isAccessoryOrSparePartFor: fits.slice(0, 10).map((name) => ({ "@type": "Product", name })) } : {}),
    offers: { "@type": "Offer", url: `https://${SITE.domain}/product/${p.slug}`, itemCondition: "https://schema.org/NewCondition", priceCurrency: "BDT", price, availability: p.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/BackOrder", seller: { "@type": "Organization", name: "MotoPro" },
      // Delivery charges (same as checkout) and the 7-day exchange from the /return-policy page, for Google's product results.
      // Delivery days: Dhaka 1–3, rest of Bangladesh 3–5 (up to a day to pack, then the courier).
      shippingDetails: ([["Dhaka", DELIVERY.INSIDE_DHAKA, 1, 2], ["", DELIVERY.OUTSIDE_DHAKA, 3, 4]] as const).map(([region, fee, tMin, tMax]) => ({
        "@type": "OfferShippingDetails",
        shippingRate: { "@type": "MonetaryAmount", value: price >= FREE_DELIVERY_OVER ? 0 : fee, currency: "BDT" },
        shippingDestination: { "@type": "DefinedRegion", addressCountry: "BD", ...(region ? { addressRegion: region } : {}) },
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
          transitTime: { "@type": "QuantitativeValue", minValue: tMin, maxValue: tMax, unitCode: "DAY" },
        },
      })),
      hasMerchantReturnPolicy: { "@type": "MerchantReturnPolicy", applicableCountry: "BD", returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow", merchantReturnDays: 7, returnMethod: ["https://schema.org/ReturnByMail", "https://schema.org/ReturnInStore"], returnFees: "https://schema.org/ReturnFeesCustomerResponsibility", refundType: "https://schema.org/ExchangeRefund", merchantReturnLink: `https://${SITE.domain}/return-policy` },
    },
  };
  return (
    <>
      {p.imageUrl && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(jsonLd) }} />}
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Shop", href: "/shop" }, { label: p.category.name, href: catHref(p.category.slug) }, { label: p.name }]} />
      <section className="mx-auto grid max-w-6xl gap-10 px-4 pb-12 pt-4 md:grid-cols-[2fr_3fr]">
        <div>
          <div className="relative bg-white">
            <WarrantyBadge months={p.warrantyMonths} big />
            <ProductImage p={p} className="mx-auto max-w-sm" sizes="(max-width: 640px) 100vw, 384px" priority />
          </div>
          {/* Thumbnails only help when there is more than one photo; a product has a single photo for now. */}
          {[p.imageUrl].filter(Boolean).length > 1 && (
            <div className="mt-4 flex gap-2"><div className="h-16 w-16 border border-zinc-300 p-1"><ProductImage p={p} sizes="64px" /></div></div>
          )}
        </div>
        <div className="space-y-6">
          <div>
            {p.brand && (
              <Link href={brandHref(p.brand)} className="mb-2 inline-flex items-center gap-2 text-sm text-zinc-600 hover:text-zinc-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {brand?.logoUrl ? <img src={brand.logoUrl} alt={`${brand.name} logo`} width={110} height={28} className="h-7 w-auto max-w-[110px] object-contain" /> : <span className="font-medium uppercase tracking-wide">{brand?.name ?? p.brand}</span>}
              </Link>
            )}
            <h1 className="text-3xl font-light tracking-tight text-zinc-900 md:text-[34px]">{p.name}</h1>
            <div className="mt-3"><Price price={price} compare={compare} big /></div>
            {compare && compare > price && <div className="mt-1 text-sm text-emerald-700">You save {tk(compare - price)}</div>}
          </div>
          <Fits bikes={fits} links={fitLinks} />
          <div className="grid grid-cols-[110px_1fr] items-center">
            <span className="text-sm text-zinc-700">Availability</span>
            <span className={`text-sm ${p.stock > 0 ? "text-emerald-700" : "text-amber-700"}`}>{specs.find(([k]) => k === "Availability")![1]}{p.stock <= 0 && <span className="text-zinc-600"> · we source it for you</span>}</span>
          </div>
          <TrackView item={{ id: p.sku, name: p.name, price, brand: p.brand, category: p.category.name }} />
          <AddToCart sizes={p.sizes.split(",").map((s) => s.trim()).filter(Boolean)} p={{ productId: p.id, slug: p.slug, name: p.name, price, stock: p.stock, image: thumb(p.imageUrl) ?? undefined, sku: p.sku, brand: p.brand, category: p.category.name }} />
          <p className="text-sm text-zinc-700">Product Liability and Sold By: <span className="text-zinc-900">MotoPro, Sector 15, Uttara, Dhaka</span></p>
        </div>
      </section>

      <section className="bg-[#f4f4f4] py-12">
        <div className="mx-auto max-w-5xl px-4">
          <SectionTitle>Specifications</SectionTitle>
          <dl className="grid gap-x-10 md:grid-cols-2">
            {specs.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[130px_1fr] gap-4 border-b border-zinc-300 py-4 text-sm">
                <dt className="text-zinc-600">{k}</dt><dd className="font-medium text-zinc-900">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-12">
        <SectionTitle>More Info</SectionTitle>
        <div className="space-y-2">
          {p.description && (
            <details open className="group bg-[#f4f4f4]">
              <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-[15px]">Product Details<Plus size={18} className="transition group-open:rotate-45" /></summary>
              <p className="whitespace-pre-line px-5 pb-5 text-sm leading-relaxed text-zinc-700">{p.description}</p>
            </details>
          )}
          {faq(site).map(([q, a]) => (
            <details key={q} className="group bg-[#f4f4f4]">
              <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-[15px]">{q}<Plus size={18} className="transition group-open:rotate-45" /></summary>
              <p className="px-5 pb-4 text-sm text-zinc-600">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {related.length > 0 && (
        <section className="mx-auto max-w-7xl px-4">
          <SectionTitle>You may also need</SectionTitle>
          <ProductRow>{related.map((r) => <div key={r.id} className="snap-start"><ProductCard p={r} /></div>)}</ProductRow>
        </section>
      )}
    </>
  );
}
