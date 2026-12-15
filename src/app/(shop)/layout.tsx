import "../shop.css";
import { db } from "@/lib/db";
import { getSite } from "@/lib/cms";
import { CartProvider } from "@/components/shop/cart";
import { Header } from "@/components/shop/Header";
import { HelpButton } from "@/components/shop/bits";
import { Footer } from "@/components/shop/Footer";
import { Analytics } from "@/components/shop/Analytics";
import { Suspense } from "react";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [categories, site, info, guides] = await Promise.all([
    db.category.findMany({ where: { products: { some: { isActive: true } } }, orderBy: { name: "asc" }, select: { name: true, slug: true } }),
    getSite(),
    db.page.findMany({ where: { published: true, showInFooter: true, isGuide: false }, orderBy: [{ sortOrder: "asc" }, { title: "asc" }], select: { slug: true, title: true } }),
    db.page.count({ where: { published: true, isGuide: true } }),
  ]);
  // Footer and menu: the information pages, plus "Guides" once one is published.
  const pages = guides ? [...info, { slug: "guides", title: "Guides" }] : info;
  return (
    <CartProvider>
      <div className="min-h-screen bg-white text-zinc-900">
        <a href="#main" className="sr-only z-[70] bg-white px-4 py-2 text-sm font-medium text-zinc-900 focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:rounded focus:shadow">Skip to content</a>
        <Header categories={categories} site={{ name: site.name, logoUrl: site.logoUrl, announcement: site.announcement }} pages={pages} />
        <main id="main" tabIndex={-1} className="min-h-[60vh] outline-none">{children}</main>
        <Footer categories={categories} site={site} pages={pages} />
        <HelpButton site={site} />
        <Suspense><Analytics ga4={site.analytics.ga4} pixel={site.analytics.metaPixel} /></Suspense>
      </div>
    </CartProvider>
  );
}
