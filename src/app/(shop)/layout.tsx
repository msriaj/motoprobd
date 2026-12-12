import "../shop.css";
import { db } from "@/lib/db";
import { getSite } from "@/lib/cms";
import { CartProvider } from "@/components/shop/cart";
import { Header } from "@/components/shop/Header";
import { HelpButton } from "@/components/shop/bits";
import { Footer } from "@/components/shop/Footer";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [categories, site, pages] = await Promise.all([
    db.category.findMany({ where: { products: { some: { isActive: true } } }, orderBy: { name: "asc" }, select: { name: true, slug: true } }),
    getSite(),
    db.page.findMany({ where: { published: true, showInFooter: true }, orderBy: [{ sortOrder: "asc" }, { title: "asc" }], select: { slug: true, title: true } }),
  ]);
  return (
    <CartProvider>
      <div className="min-h-screen bg-white text-zinc-900">
        <Header categories={categories} site={{ name: site.name, logoUrl: site.logoUrl, announcement: site.announcement }} pages={pages} />
        <main className="min-h-[60vh]">{children}</main>
        <Footer categories={categories} site={site} pages={pages} />
        <HelpButton site={site} />
      </div>
    </CartProvider>
  );
}
