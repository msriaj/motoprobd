"use client";
import Link from "next/link";
import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, CircleCheck, Info, Minus, Plus, X } from "lucide-react";
import { tk } from "@/lib/site";
import { track } from "@/lib/track";

export type CartItem = { productId: string; slug: string; name: string; price: number; qty: number; stock: number; size?: string; image?: string; sku?: string; brand?: string; category?: string };
/** Parts not in stock can still be ordered: we source them and call before delivery. Up to this many per part. */
export const REQUEST_MAX = 5;
export const onRequest = (i: { stock: number }) => i.stock <= 0;
export const limit = (i: { stock: number }) => (onRequest(i) ? REQUEST_MAX : i.stock);
const FREE_OVER = 5000;
const keyOf = (i: { productId: string; size?: string }) => `${i.productId}|${i.size ?? ""}`;
type Ctx = { items: CartItem[]; add: (i: Omit<CartItem, "qty">, qty?: number, silent?: boolean) => void; setQty: (key: string, qty: number) => void; clear: () => void; count: number; subtotal: number; ready: boolean;
  drawer: boolean; justAdded: boolean; openDrawer: () => void; closeDrawer: () => void };

const CartCtx = createContext<Ctx | null>(null);
const KEY = "motopro_cart_v1";
export { keyOf };

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const path = usePathname();
  useEffect(() => { setDrawer(false); }, [path]);
  useEffect(() => {
    try { setItems(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch {}
    setReady(true);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem(KEY, JSON.stringify(items)); }, [items, ready]);

  // Stock is per product (all sizes share it), so cap the product's total quantity across sizes.
  const used = (cur: CartItem[], productId: string, exceptKey?: string) =>
    cur.filter((c) => c.productId === productId && keyOf(c) !== exceptKey).reduce((s, c) => s + c.qty, 0);
  const add: Ctx["add"] = (i, qty = 1, silent = false) => {
    if (!silent) { setJustAdded(true); setDrawer(true); }
    setItems((cur) => {
      const k = keyOf(i);
      const ex = cur.find((c) => keyOf(c) === k);
      const room = Math.max(limit(i) - used(cur, i.productId, k), 0);
      if (ex) return cur.map((c) => (keyOf(c) === k ? { ...c, ...i, qty: Math.min(c.qty + qty, room) } : c));
      return room > 0 ? [...cur, { ...i, qty: Math.min(qty, room) }] : cur;
    });
  };
  const setQty: Ctx["setQty"] = (key, qty) =>
    setItems((cur) => (qty <= 0 ? cur.filter((c) => keyOf(c) !== key)
      : cur.map((c) => (keyOf(c) === key ? { ...c, qty: Math.min(qty, Math.max(limit(c) - used(cur, c.productId, key), 0)) } : c))));
  const clear = () => setItems([]);
  return (
    <CartCtx.Provider value={{ items, add, setQty, clear, ready, drawer, justAdded,
      openDrawer: () => { setJustAdded(false); setDrawer(true); }, closeDrawer: () => setDrawer(false), count: items.reduce((s, i) => s + i.qty, 0), subtotal: items.reduce((s, i) => s + i.qty * i.price, 0) }}>
      {children}
      <CartDrawer />
    </CartCtx.Provider>
  );
}

export function useCart() {
  const c = useContext(CartCtx);
  if (!c) throw new Error("useCart outside CartProvider");
  return c;
}

export function AddToCart({ p, sizes = [] }: { p: Omit<CartItem, "qty" | "size">; sizes?: string[] }) {
  const { add, items } = useCart();
  const router = useRouter();
  const [going, setGoing] = useState(false);
  const [qty, setQty] = useState(1);
  const [size, setSize] = useState("");
  const [done, setDone] = useState(false);
  const [needSize, setNeedSize] = useState(false);
  const inCart = items.filter((i) => i.productId === p.productId).reduce((s, i) => s + i.qty, 0);
  const request = onRequest(p);
  const max = Math.max(limit(p) - inCart, 0);
  const pick = () => {
    if (sizes.length && !size) {
      setNeedSize(true);
      document.getElementById("size-picker")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return false;
    }
    return true;
  };
  const report = () => track.addToCart({ id: p.sku ?? p.productId, name: p.name, price: p.price, qty, brand: p.brand, category: p.category });
  const addNow = () => { if (!pick()) return; report(); add({ ...p, ...(size ? { size } : {}) }, qty); setQty(1); setDone(true); setTimeout(() => setDone(false), 1500); };
  const buyNow = () => { if (!pick()) return; report(); setGoing(true); add({ ...p, ...(size ? { size } : {}) }, qty, true); router.push("/checkout"); };
  const buttons = request ? (
    max <= 0
      ? <button type="button" className="gp-btn h-12 w-full text-base" onClick={() => router.push("/checkout")}>In cart · Checkout</button>
      : <button type="button" className="gp-btn h-12 w-full text-base" onClick={addNow}>{done ? "Added" : "Order on request"}</button>
  ) : max <= 0 ? (
    <button type="button" className="gp-btn h-12 w-full text-base" onClick={() => router.push("/checkout")}>All in cart · Checkout</button>
  ) : (
    <div className="grid grid-cols-2 gap-2 sm:gap-3">
      <button type="button" className="h-12 rounded-sm border border-red-600 bg-white text-[15px] text-red-600 transition hover:bg-red-50 sm:text-base" onClick={addNow}>
        {done ? "Added" : "Add to Cart"}
      </button>
      <button type="button" disabled={going} className="gp-btn h-12 w-full text-[15px] sm:text-base" onClick={buyNow}>{going ? "Opening…" : "Buy Now"}</button>
    </div>
  );
  return (
    <div className="space-y-6">
      {sizes.length > 0 && (
        <div id="size-picker" className="grid scroll-mt-24 grid-cols-[110px_1fr] items-start">
          <span className="pt-1.5 text-sm text-zinc-700">Size</span>
          <div>
            <div className="flex flex-wrap gap-2">
              {sizes.map((s) => (
                <button key={s} type="button" onClick={() => { setSize(s); setNeedSize(false); }}
                  className={`min-w-12 rounded-sm border px-3 py-1.5 text-sm ${size === s ? "border-sky-600 text-sky-700 ring-1 ring-sky-600" : "border-zinc-300 text-zinc-600 hover:border-zinc-500"}`}>{s}</button>
              ))}
            </div>
            {needSize && <p className="mt-1.5 text-xs text-red-600">Please choose a size</p>}
          </div>
        </div>
      )}
      <div className="grid grid-cols-[110px_1fr] items-center">
        <span className="text-sm text-zinc-700">Quantity</span>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Decrease" className="h-9 w-9 text-xl text-zinc-500 disabled:opacity-30" disabled={qty <= 1} onClick={() => setQty(qty - 1)}>−</button>
          <span className="flex h-9 w-10 items-center justify-center bg-zinc-100 text-sm">{qty}</span>
          <button type="button" aria-label="Increase" className="h-9 w-9 text-xl disabled:opacity-30" disabled={qty >= max} onClick={() => setQty(qty + 1)}>+</button>
          {inCart > 0 && <span className="ml-3 text-xs text-zinc-500">{inCart} already in cart</span>}
        </div>
      </div>
      {/* Tablet / desktop: buttons in the page (on phones too when out of stock, as there is no bottom bar then) */}
      <div className={request ? "" : "hidden sm:block"}>{buttons}</div>
      {request && (
        <p className="-mt-3 rounded-sm bg-amber-50 px-3 py-2.5 text-[13px] leading-relaxed text-amber-900">
          Not on our shelf right now. Order it and we&apos;ll source it for you, then call to confirm the price and when it will arrive. Nothing to pay until then.
        </p>
      )}

      {/* Phone: pinned to the bottom of the screen, always within thumb reach. Not shown when there is nothing to buy;
          the page's own "Order on request" button stays in view instead. */}
      {!request && <div className="buy-bar fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur sm:hidden">
        {needSize && <p className="mb-1.5 text-center text-xs text-red-600">Please choose a size above</p>}
        <div className="flex items-center gap-3">
          <div className="shrink-0 leading-tight">
            <div className="text-[11px] text-zinc-500">{qty > 1 ? `${qty} × ${tk(p.price)}` : size ? `Size ${size}` : "Price"}</div>
            <div className="text-base font-medium text-zinc-900">{tk(p.price * qty)}</div>
          </div>
          <div className="flex-1">{buttons}</div>
        </div>
      </div>}
    </div>
  );
}

/** GP-shop style cart panel that slides in from the right after "Add to Cart". */
function CartDrawer() {
  const { items, setQty, subtotal, drawer, justAdded, closeDrawer } = useCart();
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeDrawer();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer, closeDrawer]);
  const total = (id: string) => items.filter((x) => x.productId === id).reduce((s, x) => s + x.qty, 0);
  const toFree = FREE_OVER - subtotal;
  return (
    <div className={`fixed inset-0 z-[60] ${drawer ? "" : "pointer-events-none"}`} inert={!drawer}>
      <div className={`absolute inset-0 bg-black/40 transition-opacity ${drawer ? "opacity-100" : "opacity-0"}`} onClick={closeDrawer} />
      <aside role="dialog" aria-label="Shopping cart"
        className={`absolute right-0 top-0 flex h-full w-[340px] max-w-[90vw] flex-col sm:w-[440px] lg:w-[480px] bg-white shadow-xl transition-transform duration-300 ${drawer ? "translate-x-0" : "translate-x-full"}`}>
        {drawer && <button type="button" aria-label="Close cart" onClick={closeDrawer} className="absolute -left-11 top-0 hidden h-11 w-11 items-center justify-center bg-white sm:flex"><X size={22} /></button>}
        <div className="flex items-center gap-2 border-b border-zinc-100 px-4 py-3 text-sm sm:px-6 sm:py-4 sm:text-base">
          {justAdded ? <><CircleCheck size={18} className="text-emerald-600" /> This item has been added to your cart</> : <span className="font-medium">Your cart</span>}
          <button type="button" aria-label="Close cart" onClick={closeDrawer} className="ml-auto p-1 sm:hidden"><X size={20} /></button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {items.length === 0 && <p className="px-4 py-10 text-center text-sm text-zinc-500">Your cart is empty.</p>}
          {items.map((i) => (
            <div key={keyOf(i)} className="flex gap-3 border-b border-zinc-100 px-4 py-3 text-sm sm:gap-4 sm:px-6 sm:py-4 sm:text-[15px]">
              <Link href={`/product/${i.slug}`} className="h-16 w-16 shrink-0 overflow-hidden rounded-sm bg-[#f4f4f4] sm:h-24 sm:w-24" tabIndex={-1} aria-hidden>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {i.image && <img src={i.image} alt="" width={96} height={96} className="h-full w-full object-contain" />}
              </Link>
              <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-3">
                <Link href={`/product/${i.slug}`} className="line-clamp-2 font-medium leading-snug hover:underline">{i.name}</Link>
                <span className="shrink-0 text-[#0078cf]">{tk(i.price * i.qty)}</span>
              </div>
              {i.size && <div className="mt-1 text-xs text-zinc-600 sm:text-sm">Size {i.size}</div>}
              <div className="mt-0.5 text-xs text-zinc-600 sm:text-sm">{tk(i.price)} each{onRequest(i) && <span className="ml-1.5 rounded-sm bg-amber-50 px-1.5 py-0.5 text-amber-900">On request</span>}</div>
              <div className="mt-2 flex items-center">
                <button type="button" aria-label="Decrease" className="p-1 text-zinc-600" onClick={() => setQty(keyOf(i), i.qty - 1)}><Minus size={14} /></button>
                <span className="w-7 text-center text-xs sm:text-sm">{i.qty}</span>
                <button type="button" aria-label="Increase" className="p-1 text-zinc-600 disabled:opacity-30" disabled={total(i.productId) >= limit(i)} onClick={() => setQty(keyOf(i), i.qty + 1)}><Plus size={14} /></button>
                <button type="button" className="ml-auto flex items-center gap-1 text-xs text-zinc-600 hover:text-zinc-900" onClick={() => setQty(keyOf(i), 0)}><X size={13} /> Remove</button>
              </div>
              </div>
            </div>
          ))}
        </div>
        <div className="space-y-3 border-t border-zinc-100 p-4 sm:p-6">
          <div className="flex justify-between text-base sm:text-lg"><span>Subtotal</span><span className="text-[#0078cf]">{tk(subtotal)}</span></div>
          {items.length > 0 && (toFree > 0 ? (
            <div>
              <p className="text-xs text-zinc-700">Add <b>{tk(toFree)}</b> more for free delivery</p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100"><div className="h-full bg-emerald-600" style={{ width: `${Math.min(100, (subtotal / FREE_OVER) * 100)}%` }} /></div>
            </div>
          ) : <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700"><CircleCheck size={14} /> You get free delivery</p>)}
          <p className="flex items-center gap-1.5 text-xs text-zinc-600"><Info size={13} /> Delivery TK 70 in Dhaka, TK 130 outside. Free pickup from our Uttara showroom.</p>
          {items.length > 0 && <Link href="/checkout" className="gp-btn h-11 w-full rounded-md sm:h-12 sm:text-base">Continue to Checkout</Link>}
          <button type="button" onClick={closeDrawer} className="flex w-full items-center justify-center gap-1 py-1 text-sm"><ChevronLeft size={16} /> Continue Shopping</button>
        </div>
      </aside>
    </div>
  );
}
