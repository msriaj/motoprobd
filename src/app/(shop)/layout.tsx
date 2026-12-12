import "../shop.css";
import { db } from "@/lib/db";
import { CartProvider } from "@/components/shop/cart";
import { Header } from "@/components/shop/Header";
import { HelpButton } from "@/components/shop/bits";
import { Footer } from "@/components/shop/Footer";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const categories = await db.category.findMany({ where: { products: { some: { isActive: true } } }, orderBy: { name: "asc" }, select: { name: true, slug: true } });
  return (
    <CartProvider>
      <div className="min-h-screen bg-white text-zinc-900">
        <Header categories={categories} />
        <main className="min-h-[60vh]">{children}</main>
        <Footer categories={categories} />
        <HelpButton />
      </div>
    </CartProvider>
  );
}
