import "../shop.css";
import { CartProvider } from "@/components/shop/cart";
import { BackButton } from "@/components/shop/BackButton";
import Link from "next/link";

/** GP-shop style focused checkout: back arrow + logo only, no navigation or footer. */
export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <div className="min-h-screen bg-white text-zinc-900">
        <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white">
          <div className="relative mx-auto flex h-14 max-w-7xl items-center px-3">
            <BackButton />
            <Link href="/" className="absolute left-1/2 -translate-x-1/2 text-2xl font-black tracking-tight" aria-label="MotoPro home">
              <span className="text-red-600">Moto</span>Pro
            </Link>
          </div>
        </header>
        <main className="pb-16">{children}</main>
      </div>
    </CartProvider>
  );
}
