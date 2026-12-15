"use client";
import Link from "next/link";
import { useCart, keyOf, limit } from "@/components/shop/cart";
import { tk } from "@/lib/site";

export default function CartPage() {
  const { items, setQty, subtotal, ready } = useCart();
  return (
    <div className="mx-auto max-w-5xl px-4">
      <nav className="py-3 text-xs text-zinc-500"><Link href="/" className="hover:text-zinc-900">Home</Link> › <span className="text-zinc-800">Cart</span></nav>
      <h1 className="pb-8 pt-4 text-center text-3xl font-light md:text-[40px]">Your Cart</h1>
      {!ready ? null : !items.length ? (
        <div className="py-12 text-center"><p className="mb-6 text-zinc-500">Your cart is empty.</p><Link href="/shop" className="gp-btn">Browse parts</Link></div>
      ) : (
        <div className="grid gap-8 md:grid-cols-[1fr_320px]">
          <div className="border-t border-zinc-200">
            {items.map((i) => (
              <div key={keyOf(i)} className="flex flex-wrap items-center gap-3 border-b border-zinc-200 py-4">
                <Link href={`/product/${i.slug}`} className="min-w-[180px] flex-1 hover:text-red-600">{i.name}<div className="text-sm text-zinc-500">{i.size ? `Size ${i.size} · ` : ""}{tk(i.price)} each</div></Link>
                <div className="flex items-center">
                  <button aria-label="Decrease" className="h-9 w-9 text-xl text-zinc-500" onClick={() => setQty(keyOf(i), i.qty - 1)}>−</button>
                  <span className="flex h-9 w-10 items-center justify-center bg-zinc-100 text-sm">{i.qty}</span>
                  <button aria-label="Increase" className="h-9 w-9 text-xl disabled:opacity-30" disabled={items.filter((x) => x.productId === i.productId).reduce((s, x) => s + x.qty, 0) >= limit(i)} onClick={() => setQty(keyOf(i), i.qty + 1)}>+</button>
                </div>
                <div className="w-28 text-right">{tk(i.qty * i.price)}</div>
                <button className="text-sm text-zinc-500 hover:text-red-600" onClick={() => setQty(keyOf(i), 0)}>Remove</button>
              </div>
            ))}
          </div>
          <div className="h-fit space-y-4 bg-[#f4f4f4] p-5">
            <div className="flex justify-between text-lg"><span>Subtotal</span><span>{tk(subtotal)}</span></div>
            <p className="text-xs text-zinc-500">Delivery charge is added at checkout. Free delivery over TK 5,000.</p>
            <Link href="/checkout" className="gp-btn h-12 w-full text-base">Proceed to Checkout</Link>
            <Link href="/shop" className="block text-center text-sm text-zinc-600 hover:text-zinc-900">Continue shopping</Link>
          </div>
        </div>
      )}
    </div>
  );
}
