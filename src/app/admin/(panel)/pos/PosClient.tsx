"use client";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ScanBarcode, Minus, Plus, Trash2, CircleCheck, Printer } from "lucide-react";
import { submitSale } from "./actions";

type P = { id: string; name: string; sku: string; barcode: string | null; brand: string; compatibleBikes: string; salePrice: number; stock: number };
const tk = (n: number) => "৳" + n.toLocaleString("en-BD", { maximumFractionDigits: 2 });

export function PosClient({ products, maxDiscountPct }: { products: P[]; maxDiscountPct: number | null }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [discount, setDiscount] = useState(0);
  const [discountReason, setDiscountReason] = useState("");
  const [method, setMethod] = useState<"CASH" | "CARD" | "BKASH" | "NAGAD" | "BANK">("CASH");
  const [cname, setCname] = useState("");
  const [phone, setPhone] = useState("");
  const [received, setReceived] = useState(0);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const searchRef = useRef<HTMLInputElement>(null);
  // How to print after "Complete sale": thermal receipt (80/58 mm) or A4 invoice. Saved per computer.
  const [printAs, setPrintAs] = useState<"80" | "58" | "a4" | "none">("80");
  useEffect(() => { const v = localStorage.getItem("motopro_pos_print"); if (v === "80" || v === "58" || v === "a4" || v === "none") setPrintAs(v); }, []);
  const choosePrint = (v: typeof printAs) => { setPrintAs(v); localStorage.setItem("motopro_pos_print", v); };

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return products.slice(0, 24);
    return products.filter((p) => [p.name, p.sku, p.barcode ?? "", p.brand, p.compatibleBikes].some((f) => f.toLowerCase().includes(s))).slice(0, 40);
  }, [q, products]);

  function add(p: P) {
    setError("");
    setCart((c) => {
      const cur = c[p.id] ?? 0;
      if (cur + 1 > p.stock) { setError(`Only ${p.stock} in stock for ${p.name}`); return c; }
      return { ...c, [p.id]: cur + 1 };
    });
  }
  function setQty(id: string, qty: number) {
    const p = byId.get(id)!;
    setCart((c) => {
      const n = { ...c };
      if (qty <= 0) delete n[id]; else n[id] = Math.min(qty, p.stock);
      return n;
    });
  }
  function onSearchEnter() {
    const exact = products.find((p) => p.barcode === q.trim() || p.sku.toLowerCase() === q.trim().toLowerCase());
    const pick = exact ?? (results.length === 1 ? results[0] : undefined);
    if (pick) { add(pick); setQ(""); }
  }

  const lines = Object.entries(cart).map(([id, qty]) => ({ p: byId.get(id)!, qty }));
  const subtotal = lines.reduce((s, l) => s + l.p.salePrice * l.qty, 0);
  const disc = Math.min(Math.max(discount, 0), subtotal);
  const total = subtotal - disc;

  function checkout() {
    setError("");
    start(async () => {
      const r = await submitSale({
        items: lines.map((l) => ({ productId: l.p.id, qty: l.qty })),
        discount: disc, discountReason, paymentMethod: method, customerName: cname || undefined, customerPhone: phone || "",
      });
      if (!r.ok) { setError(r.error); return; }
      const paidQs = method === "CASH" && received > 0 ? `&paid=${received}` : "";
      if (printAs === "a4") router.push(`/admin/sales/${r.id}?print=1`);
      else if (printAs === "none") router.push(`/admin/sales/${r.id}/receipt?w=80${paidQs}`); // shown on screen, no print dialog
      else router.push(`/admin/sales/${r.id}/receipt?print=1&w=${printAs}${paidQs}`);
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <section className="lg:col-span-3">
        <h1 className="mb-1 text-xl font-semibold tracking-tight">Counter Sale</h1><p className="mb-4 text-sm text-zinc-500">Scan a barcode or tap a part to add it to the cart.</p>
        <div className="relative mb-3"><ScanBarcode size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
        <input ref={searchRef} autoFocus className="input py-2.5 pl-10 text-base" value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onSearchEnter(); } }}
          placeholder="Scan barcode or search name / SKU / bike model…" /></div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {results.map((p) => (
            <button key={p.id} type="button" disabled={p.stock === 0} onClick={() => add(p)}
              className="rounded-xl border border-zinc-200 bg-white p-3 text-left text-sm transition hover:border-zinc-900 disabled:opacity-40">
              <div className="line-clamp-2 font-medium">{p.name}</div>
              <div className="truncate text-xs text-zinc-500">{p.brand} · {p.compatibleBikes}</div>
              <div className="mt-1 flex justify-between"><span className="font-semibold text-zinc-900">{tk(p.salePrice)}</span>
                <span className={`text-xs ${p.stock === 0 ? "text-red-600" : "text-zinc-500"}`}>{p.stock === 0 ? "Out" : `${p.stock} left`}</span></div>
            </button>
          ))}
        </div>
      </section>

      <aside className="card h-fit space-y-3 lg:sticky lg:top-6 lg:col-span-2">
        <h2 className="card-title">Cart <span className="ml-1 rounded-md bg-zinc-100 px-1.5 py-0.5 text-xs font-medium text-zinc-600">{lines.length}</span></h2>
        {!lines.length && <p className="text-sm text-zinc-500">Tap a product or scan a barcode.</p>}
        <div className="max-h-72 space-y-2 overflow-y-auto">
          {lines.map(({ p, qty }) => (
            <div key={p.id} className="flex items-center gap-2 text-sm">
              <div className="flex-1"><div className="font-medium">{p.name}</div><div className="text-xs text-zinc-500">{tk(p.salePrice)} × {qty}</div></div>
              <button type="button" className="btn-ghost px-2 py-1" onClick={() => setQty(p.id, qty - 1)} aria-label="Decrease"><Minus size={14} /></button>
              <input className="input w-14 px-1 py-1 text-center" type="number" value={qty} onChange={(e) => setQty(p.id, Number(e.target.value))} />
              <button type="button" className="btn-ghost px-2 py-1" onClick={() => setQty(p.id, qty + 1)} aria-label="Increase"><Plus size={14} /></button>
              <div className="w-20 text-right font-semibold">{tk(p.salePrice * qty)}</div>
            </div>
          ))}
        </div>
        <hr />
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label">Customer name</label><input className="input" value={cname} onChange={(e) => setCname(e.target.value)} placeholder="Walk-in" /></div>
          <div><label className="label">Phone (optional)</label><input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" /></div>
          <div><label className="label">Discount (৳){maxDiscountPct !== null && subtotal > 0 ? ` · max ${tk(Math.floor(subtotal * maxDiscountPct / 100))}` : ""}</label><input className="input" type="number" min={0} value={discount || ""} onChange={(e) => setDiscount(Number(e.target.value))} /></div>
          <div><label className="label">Payment</label>
            <select className="input" value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
              <option value="CASH">Cash</option><option value="BKASH">bKash</option><option value="NAGAD">Nagad</option><option value="CARD">Card</option><option value="BANK">Bank</option>
            </select></div>
        </div>
        {disc > 0 && <div><label className="label">Discount reason</label><input className="input" value={discountReason} onChange={(e) => setDiscountReason(e.target.value)} placeholder="e.g. regular mechanic, damaged box" maxLength={120} /></div>}
        <div className="space-y-1 text-sm">
          <div className="flex justify-between"><span>Subtotal</span><span>{tk(subtotal)}</span></div>
          <div className="flex justify-between"><span>Discount</span><span>− {tk(disc)}</span></div>
          <div className="flex justify-between text-lg font-bold"><span>Total</span><span>{tk(total)}</span></div>
        </div>
        {method === "CASH" && (
          <div className="flex items-center gap-2 text-sm">
            <label className="label m-0">Cash received</label>
            <input className="input w-28" type="number" value={received || ""} onChange={(e) => setReceived(Number(e.target.value))} />
            {received > 0 && <span className={received >= total ? "font-semibold text-emerald-600" : "text-red-600"}>Change: {tk(received - total)}</span>}
          </div>
        )}
        {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="flex items-center gap-2 text-xs text-zinc-500">
          <Printer size={14} /> After sale
          <div className="flex overflow-hidden rounded-lg border border-zinc-200">
            {([["80", "Receipt 80mm"], ["58", "58mm"], ["a4", "A4 invoice"], ["none", "Don't print"]] as const).map(([v, l]) => (
              <button key={v} type="button" onClick={() => choosePrint(v)}
                className={`px-2.5 py-1.5 ${printAs === v ? "bg-zinc-900 text-white" : "bg-white text-zinc-700 hover:bg-zinc-50"}`}>{l}</button>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-ghost" aria-label="Clear cart" onClick={() => { setCart({}); setDiscount(0); setDiscountReason(""); setCname(""); setPhone(""); setReceived(0); searchRef.current?.focus(); }}><Trash2 size={16} /> Clear</button>
          <button type="button" className="btn flex-1 py-3 text-base" disabled={!lines.length || pending} onClick={checkout}>
            <CircleCheck size={18} /> {pending ? "Saving…" : `Complete sale · ${tk(total)}`}
          </button>
        </div>
      </aside>
    </div>
  );
}
