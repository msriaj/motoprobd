"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { track } from "@/lib/track";
import { useRouter } from "next/navigation";
import { onRequest, useCart } from "@/components/shop/cart";
import { Banknote, ChevronDown, CreditCard, Store, Truck } from "lucide-react";
import { placeOrderAction } from "./actions";
import { tk } from "@/lib/site";
import { DISTRICTS, areaForDistrict } from "@/lib/districts";

const Req = () => <span className="text-red-600">*</span>;

function Choice({ checked, onSelect, disabled, children }: { checked: boolean; onSelect: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <label className={`flex items-center gap-3 rounded-lg border px-3 py-3 text-sm ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"} ${checked ? "border-red-600 ring-1 ring-red-600" : "border-slate-300"}`}>
      <input type="radio" className="h-4 w-4 accent-red-600" checked={checked} disabled={disabled} onChange={onSelect} />
      {children}
    </label>
  );
}

export function CheckoutForm({ sslEnabled }: { sslEnabled: boolean }) {
  const { items, subtotal, clear, ready } = useCart();
  const router = useRouter();
  const [mode, setMode] = useState<"HOME" | "PICKUP">("HOME");
  const [district, setDistrict] = useState("");
  const [thanas, setThanas] = useState<string[]>([]);
  const [thana, setThana] = useState("");
  // Pathao's zones for the district, loaded only once a district is chosen (keeps the page light)
  useEffect(() => {
    setThana("");
    if (!district) { setThanas([]); return; }
    let live = true;
    import("@/lib/thanas.json").then((m) => { if (live) setThanas((m.default as unknown as Record<string, string[]>)[district] ?? []); });
    return () => { live = false; };
  }, [district]);
  const [pay, setPay] = useState<"COD" | "SSLCOMMERZ">("COD");
  const [summary, setSummary] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const pickup = mode === "PICKUP";
  // The charge follows the district: only Dhaka district is Inside Dhaka
  const area = pickup ? "PICKUP" : district ? areaForDistrict(district) : null;
  const free = subtotal >= 5000;
  const delivery = !area || area === "PICKUP" || free ? 0 : area === "INSIDE_DHAKA" ? 70 : 130;
  const priced = area !== null; // until a district is chosen the delivery charge isn't known
  const requested = items.filter(onRequest);
  const started = useRef(false);
  useEffect(() => {
    if (!ready || !items.length || started.current) return;
    started.current = true;
    const t = setTimeout(() => track.beginCheckout(items.map((i) => ({ id: i.sku ?? i.productId, name: i.name, price: i.price, qty: i.qty, brand: i.brand, category: i.category }))), 1200);
    return () => clearTimeout(t);
  }, [ready, items]);

  if (!ready) return null;
  if (!items.length) return <div className="py-10 text-center"><p className="mb-6 text-zinc-500">Your cart is empty.</p><Link className="gp-btn" href="/shop">Shop parts</Link></div>;

  function submit(fd: FormData) {
    setError("");
    if (!pickup && !district) { setError("Choose your district"); document.getElementById("district")?.focus(); return; }
    if (!pickup && !thana) { setError("Choose your area / thana"); document.getElementById("thana-pick")?.focus(); return; }
    start(async () => {
      const r = await placeOrderAction({
        name: String(fd.get("name")), phone: String(fd.get("phone")).replace(/\s|-/g, ""), email: String(fd.get("email") || ""),
        address: String(fd.get("address") ?? ""), area: mode, district: pickup ? "" : district, thana, note: String(fd.get("note") || ""), paymentMethod: requested.length ? "COD" : pay,
        items: items.map((i) => ({ productId: i.productId, qty: i.qty, ...(i.size ? { size: i.size } : {}) })),
      });
      if (!r.ok) { setError(r.error); return; }
      clear();
      if (r.redirect.startsWith("http")) window.location.href = r.redirect; else router.push(r.redirect);
    });
  }

  return (
    <form action={submit}>
      {/* Collapsible order summary with the total on the right */}
      <div className="mb-6">
        <button type="button" onClick={() => setSummary((s) => !s)} aria-expanded={summary} className="flex w-full items-center justify-between py-2">
          <span className="flex items-center gap-1.5 text-xl font-medium text-[#0078cf]">Order Summary <ChevronDown size={18} className={`transition ${summary ? "rotate-180" : ""}`} /></span>
          <span className="text-lg">{tk(subtotal + delivery)}{!priced && <span className="text-xs text-zinc-500"> + delivery</span>}</span>
        </button>
        {summary && (
          <div className="mt-2 space-y-2 rounded-lg bg-[#f5f5f5] p-4 text-sm">
            {items.map((i) => (
              <div key={`${i.productId}|${i.size ?? ""}`} className="flex justify-between gap-4">
                <span>{i.name}{i.size ? ` (Size ${i.size})` : ""} × {i.qty}{onRequest(i) && <span className="text-amber-800"> · on request</span>}</span><span className="shrink-0">{tk(i.price * i.qty)}</span>
              </div>
            ))}
            <div className="flex justify-between border-t border-zinc-200 pt-2"><span>Subtotal</span><span>{tk(subtotal)}</span></div>
            <div className="flex justify-between"><span>Delivery</span><span>{!priced ? "Choose district" : delivery ? tk(delivery) : "Free"}</span></div>
            <div className="flex justify-between font-semibold"><span>Total</span><span>{tk(subtotal + delivery)}</span></div>
          </div>
        )}
      </div>

      {requested.length > 0 && (
        <p className="mb-6 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
          {requested.length === items.length ? (items.length === 1 ? "This part is" : "These parts are") : `${requested.length} of your parts ${requested.length === 1 ? "is" : "are"}`} ordered on request. We&apos;ll source {requested.length === 1 ? "it" : "them"} and call you to confirm the price and timing. Nothing to pay until then.
        </p>
      )}
      <h2 className="mb-4 text-2xl font-medium">Delivery Information</h2>
      <div className="space-y-4">
        <div><label className="gp-label" htmlFor="name">Full Name<Req /></label><input id="name" className="gp-input" name="name" required autoComplete="name" /></div>
        <div><label className="gp-label" htmlFor="phone">Mobile Number<Req /></label><input id="phone" className="gp-input" name="phone" required placeholder="01XXXXXXXXX" inputMode="tel" autoComplete="tel" /></div>
        <div><label className="gp-label" htmlFor="email">Email ID</label><input id="email" className="gp-input" name="email" type="email" autoComplete="email" /></div>
        <div><span className="gp-label">Delivery<Req /></span>
          <div className="grid grid-cols-2 gap-3">
            <Choice checked={!pickup} onSelect={() => setMode("HOME")}><Truck size={18} className="text-zinc-600" />Home delivery</Choice>
            <Choice checked={pickup} onSelect={() => setMode("PICKUP")}><Store size={18} className="text-zinc-600" />Showroom pickup (free)</Choice>
          </div>
        </div>
        {!pickup && <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="gp-label" htmlFor="district">District / city<Req /></label>
              <div className="relative">
                <select id="district" className={`gp-input appearance-none pr-9 ${district ? "" : "text-zinc-400"}`} value={district} onChange={(e) => { setDistrict(e.target.value); setError(""); }} required autoComplete="address-level2">
                  <option value="">Choose district</option>
                  {DISTRICTS.map((d) => <option key={d} value={d} className="text-zinc-900">{d}</option>)}
                </select>
                <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              </div>
            </div>
            <div><label className="gp-label" htmlFor="thana-pick">Area / thana<Req /></label>
              <div className="relative">
                <select id="thana-pick" className={`gp-input appearance-none pr-9 ${thana ? "" : "text-zinc-400"}`} value={thana} onChange={(e) => setThana(e.target.value)} required disabled={!thanas.length}>
                  <option value="" disabled>{district ? "Choose area / thana" : "Choose district first"}</option>
                  {thanas.map((t) => <option key={t} value={t} className="text-zinc-900">{t}</option>)}
                </select>
                <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              </div>
            </div>
          </div>
          <div><label className="gp-label" htmlFor="address">Street address<Req /></label><textarea id="address" className="gp-input h-auto py-2.5" name="address" rows={2} required placeholder="House, road, village / para, nearest landmark" autoComplete="street-address" /></div>
          {area && area !== "PICKUP" && (
            <div className="flex items-center justify-between rounded-lg border border-red-600 px-3 py-3 text-sm ring-1 ring-red-600">
              <span><span className="font-medium">{area === "INSIDE_DHAKA" ? "Inside Dhaka" : "Outside Dhaka"}</span><span className="text-zinc-500"> · {area === "INSIDE_DHAKA" ? "1–3" : "3–5"} days</span></span>
              <span className="font-medium">{free ? "Free" : tk(delivery)}</span>
            </div>
          )}
        </>}
        {pickup && <p className="rounded-lg bg-zinc-50 px-3 py-2.5 text-sm text-zinc-700">Collect from our showroom in Sector 15, Uttara. We&apos;ll call you when your order is ready. Pay at the showroom.</p>}
        <div><label className="gp-label" htmlFor="note">Note for us</label><input id="note" className="gp-input" name="note" placeholder="Bike model / year, preferred delivery time…" /></div>
      </div>

      <h2 className="mb-4 mt-8 text-2xl font-medium">Payment Method</h2>
      <div className="space-y-3">
        <Choice checked={pay === "COD" || requested.length > 0} onSelect={() => setPay("COD")}><Banknote size={18} className="text-zinc-600" />{pickup ? "Pay at the showroom" : "Cash on delivery"}</Choice>
        <Choice checked={pay === "SSLCOMMERZ" && !requested.length} onSelect={() => setPay("SSLCOMMERZ")} disabled={!sslEnabled || requested.length > 0}>
          <CreditCard size={18} className="text-zinc-600" />Pay online: bKash, Nagad, Rocket, Visa, Mastercard{!sslEnabled && <span className="text-xs">(coming soon)</span>}
        </Choice>
      </div>

      {error && <p className="mt-6 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button className="mt-8 h-11 w-full rounded-md bg-red-600 text-lg font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-red-300" disabled={pending}>
        {pending ? "Placing order…" : pay === "COD" || requested.length ? `Place Order · ${tk(subtotal + delivery)}` : `Pay ${tk(subtotal + delivery)}`}
      </button>
      <p className="mt-3 text-center text-xs text-zinc-600">We&apos;ll call you to confirm before {pickup ? "pickup" : "delivery"}.</p>
    </form>
  );
}
