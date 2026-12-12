"use client";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ScanBarcode, Minus, Plus, Trash2, CircleCheck, Store, TriangleAlert, X, User } from "lucide-react";
import { submitSale, findCustomer, searchCustomers, type CustomerHit } from "./actions";

type P = { id: string; name: string; sku: string; barcode: string | null; brand: string; compatibleBikes: string; salePrice: number; stock: number; tierPrices: number[]; noCost: boolean };
type Dealer = { id: string; label: string; phone: string; tier: number; limit: number; due: number };
type Tier = { name: string; pct: number };
type Method = "CASH" | "CARD" | "BKASH" | "NAGAD" | "BANK";
const tk = (n: number) => "৳" + n.toLocaleString("en-BD", { maximumFractionDigits: 2 });
const METHODS: [Method, string][] = [["CASH", "Cash"], ["BKASH", "bKash"], ["NAGAD", "Nagad"], ["CARD", "Card"], ["BANK", "Bank"]];
const PRINTS = [["80", "Receipt 80mm"], ["58", "Receipt 58mm"], ["a4", "A4 invoice"], ["none", "Don't print"]] as const;

/** Small toggle button used for payment method / dealer payment choices. */
function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick}
      className={`flex-1 rounded-lg border px-2 py-2 text-sm font-medium transition ${on ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"}`}>{children}</button>
  );
}

export function PosClient({ products, maxDiscountPct, tiers, dealers, canOverLimit, initialDealer }: {
  products: P[]; maxDiscountPct: number | null; tiers: Tier[]; dealers: Dealer[]; canOverLimit: boolean; initialDealer: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [showDisc, setShowDisc] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [discountReason, setDiscountReason] = useState("");
  const [method, setMethod] = useState<Method>("CASH");
  // One customer box: type a name or phone (retail), or pick a dealer from the suggestions (wholesale).
  const [cust, setCust] = useState("");
  const [cname, setCname] = useState("");
  const [addr, setAddr] = useState("");
  const [known, setKnown] = useState<"" | "new" | "returning">("");
  const [custOpen, setCustOpen] = useState(false);
  const [received, setReceived] = useState(0);
  const [dealerId, setDealerId] = useState(dealers.some((d) => d.id === initialDealer) ? initialDealer : "");
  const [payMode, setPayMode] = useState<"full" | "part" | "credit">("full");
  const [partPaid, setPartPaid] = useState(0);
  const [overLimit, setOverLimit] = useState(false);
  const dealer = dealers.find((d) => d.id === dealerId);
  const tier = dealer ? tiers[dealer.tier] : undefined;
  const priceOf = (p: P) => (dealer ? p.tierPrices[dealer.tier] ?? p.salePrice : p.salePrice);
  const isPhone = /^0\d*$/.test(cust.trim());
  const phone = isPhone ? cust.trim() : "";
  const fullPhone = /^01\d{9}$/.test(phone) ? phone : "";
  // Returning customer: fill in the saved name and address (only into empty boxes, never over what was typed).
  const filled = useRef({ name: "", addr: "" }); // what we last auto-filled, so a corrected phone replaces it
  useEffect(() => {
    const prev = filled.current;
    setCname((v) => (v && v === prev.name ? "" : v));
    setAddr((v) => (v && v === prev.addr ? "" : v));
    filled.current = { name: "", addr: "" };
    if (!fullPhone) { setKnown(""); return; }
    let live = true;
    findCustomer(fullPhone).then((c) => {
      if (!live) return;
      if (!c || c.isDealer) { setKnown(c?.isDealer ? "" : "new"); return; }
      setKnown("returning");
      filled.current = { name: c.name, addr: c.address };
      setCname((v) => v || c.name);
      setAddr((v) => v || c.address);
    }).catch(() => {});
    return () => { live = false; };
  }, [fullPhone]);
  // Saved retail customers matching what's typed (searched on the server, short pause after typing).
  const [hits, setHits] = useState<CustomerHit[]>([]);
  useEffect(() => {
    const t = cust.trim();
    if (t.length < 2 || /^01\d{9}$/.test(t)) { setHits([]); return; }
    let live = true;
    const h = setTimeout(() => { searchCustomers(t).then((r) => { if (live) setHits(r); }).catch(() => {}); }, 250);
    return () => { live = false; clearTimeout(h); };
  }, [cust]);
  function pickCustomer(c: CustomerHit) {
    setCust(c.phone); setCname(c.name); setAddr(c.address); setCustOpen(false);
  }
  const dealerMatches = useMemo(() => {
    const s = cust.trim().toLowerCase();
    if (!s) return dealers.slice(0, 6);
    return dealers.filter((d) => d.label.toLowerCase().includes(s) || d.phone.includes(s)).slice(0, 6);
  }, [cust, dealers]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const searchRef = useRef<HTMLInputElement>(null);
  // How to print after "Complete sale": thermal receipt (80/58 mm) or A4 invoice. Saved per computer.
  const [printAs, setPrintAs] = useState<"80" | "58" | "a4" | "none">("80");
  useEffect(() => { const v = localStorage.getItem("motopro_pos_print"); if (v === "80" || v === "58" || v === "a4" || v === "none") setPrintAs(v); }, []);
  const choosePrint = (v: typeof printAs) => { setPrintAs(v); localStorage.setItem("motopro_pos_print", v); };
  function pickDealer(id: string) { setDealerId(id); setCust(""); setCname(""); setAddr(""); setCustOpen(false); setPayMode("full"); setPartPaid(0); setOverLimit(false); }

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
  const subtotal = lines.reduce((s, l) => s + priceOf(l.p) * l.qty, 0);
  const retailTotal = lines.reduce((s, l) => s + l.p.salePrice * l.qty, 0);
  const disc = Math.min(Math.max(discount, 0), subtotal);
  const total = subtotal - disc;
  const paid = !dealer || payMode === "full" ? total : payMode === "credit" ? 0 : Math.min(Math.max(partPaid, 0), total);
  const due = dealer ? Math.round((total - paid) * 100) / 100 : 0;
  const after = dealer ? dealer.due + due : 0;
  const overBy = dealer && due > 0 ? after - dealer.limit : 0;
  const blockedCredit = !!dealer && due > 0 && overBy > 0.001 && (!canOverLimit || !overLimit);

  function checkout() {
    setError("");
    if (!dealer && phone && !/^01\d{9}$/.test(phone)) { setError("Phone must be 11 digits starting with 01"); return; }
    if (disc > 0 && discountReason.trim().length < 3) { setError("Write a reason for the discount"); setShowDisc(true); return; }
    start(async () => {
      const r = await submitSale({
        items: lines.map((l) => ({ productId: l.p.id, qty: l.qty })),
        discount: disc, discountReason, paymentMethod: method,
        ...(dealer ? { dealerId: dealer.id, paidNow: paid, allowOverLimit: overLimit } : { customerName: (isPhone ? cname : cust).trim() || undefined, customerPhone: phone, customerAddress: phone ? addr : "" }),
      });
      if (!r.ok) { setError(r.error); return; }
      const paidQs = method === "CASH" && received > 0 && !dealer ? `&paid=${received}` : "";
      if (printAs === "a4") router.push(`/admin/sales/${r.id}?print=1`);
      else if (printAs === "none") router.push(`/admin/sales/${r.id}/receipt?w=80${paidQs}`); // shown on screen, no print dialog
      else router.push(`/admin/sales/${r.id}/receipt?print=1&w=${printAs}${paidQs}`);
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <section className="lg:col-span-3">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h1 className="text-xl font-semibold tracking-tight">Counter Sale</h1>
          {dealer && <span className="rounded-md bg-zinc-900 px-2 py-1 text-xs font-semibold text-white"><Store size={12} className="mr-1 inline" />Dealer prices · {tier?.name}</span>}
        </div>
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
              <div className="mt-1 flex items-baseline justify-between gap-1"><span className="font-semibold text-zinc-900">{tk(priceOf(p))}{dealer && priceOf(p) < p.salePrice && <s className="ml-1 text-xs font-normal text-zinc-400">{tk(p.salePrice)}</s>}</span>
                <span className={`text-xs ${p.stock === 0 ? "text-red-600" : "text-zinc-500"}`}>{p.stock === 0 ? "Out" : `${p.stock} left`}</span></div>
            </button>
          ))}
        </div>
      </section>

      <aside className="card flex h-fit flex-col gap-3 p-0 lg:sticky lg:top-20 lg:col-span-2 lg:max-h-[calc(100vh-6rem)]">
        <div className="space-y-3 overflow-y-auto p-4 pb-0">
          {/* Customer */}
          {dealer ? (
            <div className="rounded-xl bg-zinc-900 px-3 py-2.5 text-white">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0"><div className="truncate font-semibold"><Store size={14} className="mr-1 inline" />{dealer.label}</div>
                  <div className="text-xs text-zinc-300">{tier?.name} price · {dealer.phone}</div></div>
                <button type="button" onClick={() => pickDealer("")} className="rounded-md p-1 text-zinc-300 hover:bg-white/10 hover:text-white" aria-label="Remove dealer (back to retail)"><X size={16} /></button>
              </div>
              <div className="mt-1.5 flex justify-between text-xs"><span>Owes {tk(dealer.due)}</span><span>{dealer.limit ? `Limit ${tk(dealer.limit)}` : "No credit"}</span></div>
            </div>
          ) : (
            <div className="relative">
              <User size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input className="input pl-9" value={cust} onChange={(e) => { setCust(e.target.value); setCustOpen(true); }} onFocus={() => setCustOpen(true)} onBlur={() => setTimeout(() => setCustOpen(false), 150)}
                placeholder={dealers.length ? "Walk-in · search customer or dealer, or type phone" : "Walk-in · search customer or type phone"} aria-label="Customer" />
              {custOpen && ((dealers.length > 0 && dealerMatches.length > 0) || hits.length > 0) && (
                <div className="mt-1 max-h-72 overflow-y-auto rounded-lg border border-zinc-200 bg-white shadow-sm">
                  {dealerMatches.length > 0 && <>
                    <div className="px-3 pt-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">Dealers · wholesale price</div>
                    {dealerMatches.map((d) => (
                      <button key={d.id} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pickDealer(d.id)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-zinc-50">
                        <span className="min-w-0"><span className="block truncate font-medium">{d.label}</span><span className="text-xs text-zinc-500">{d.phone} · {tiers[d.tier]?.name}</span></span>
                        <span className={`shrink-0 text-xs ${d.due > d.limit && d.due > 0 ? "text-red-600" : "text-zinc-500"}`}>owes {tk(d.due)}</span>
                      </button>
                    ))}
                  </>}
                  {hits.length > 0 && <>
                    <div className="border-t border-zinc-100 px-3 pt-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">Customers</div>
                    {hits.map((c) => (
                      <button key={c.phone} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pickCustomer(c)} className="block w-full px-3 py-2 text-left text-sm hover:bg-zinc-50">
                        <span className="block truncate font-medium">{c.name}</span>
                        <span className="block truncate text-xs text-zinc-500">{c.phone}{c.address ? ` · ${c.address}` : ""}</span>
                      </button>
                    ))}
                  </>}
                </div>
              )}
              {fullPhone && (
                <div className="mt-2 space-y-2">
                  {known === "returning" && <p className="text-xs font-medium text-emerald-700">Returning customer, details filled in</p>}
                  <input className="input" value={cname} onChange={(e) => setCname(e.target.value)} placeholder="Customer name (optional)" aria-label="Customer name" maxLength={100} />
                  <textarea className="input min-h-0 resize-none" rows={2} value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="Address (optional): house, road, area" aria-label="Customer address" maxLength={300} />
                </div>
              )}
              {!fullPhone && !isPhone && cust.trim() && !(custOpen && (hits.length > 0 || dealerMatches.length > 0)) && <p className="mt-1 text-xs text-zinc-500">Add a phone number to save the customer and their address.</p>}
            </div>
          )}

          {/* Items */}
          {!lines.length ? <p className="rounded-lg border border-dashed border-zinc-200 py-6 text-center text-sm text-zinc-500">Scan a barcode or tap a part</p> : (
            <div className="divide-y divide-zinc-100">
              {lines.map(({ p, qty }) => (
                <div key={p.id} className="flex items-center gap-2 py-2 text-sm">
                  <div className="min-w-0 flex-1"><div className="truncate font-medium">{p.name}</div>
                    <div className="text-xs text-zinc-500">{tk(priceOf(p))}{dealer && priceOf(p) < p.salePrice && <s className="ml-1 text-zinc-400">{tk(p.salePrice)}</s>}{dealer && p.noCost && <span className="ml-1 text-amber-700">· retail price (no cost yet)</span>}</div></div>
                  <div className="flex items-center rounded-lg border border-zinc-200">
                    <button type="button" className="px-2 py-1.5 text-zinc-600 hover:text-zinc-900" onClick={() => setQty(p.id, qty - 1)} aria-label="Decrease">{qty === 1 ? <Trash2 size={14} /> : <Minus size={14} />}</button>
                    <input className="w-9 border-0 p-0 text-center text-sm focus:ring-0" type="number" value={qty} onChange={(e) => setQty(p.id, Number(e.target.value))} aria-label="Quantity" />
                    <button type="button" className="px-2 py-1.5 text-zinc-600 hover:text-zinc-900" onClick={() => setQty(p.id, qty + 1)} aria-label="Increase"><Plus size={14} /></button>
                  </div>
                  <div className="w-16 text-right font-semibold">{tk(priceOf(p) * qty)}</div>
                </div>
              ))}
            </div>
          )}

          {/* Discount (hidden until needed) */}
          {lines.length > 0 && (!showDisc && !disc ? (
            <button type="button" className="text-sm font-medium text-zinc-600 underline-offset-2 hover:underline" onClick={() => setShowDisc(true)}>+ Add discount</button>
          ) : (
            <div className="grid grid-cols-5 gap-2">
              <input className="input col-span-2" type="number" min={0} autoFocus value={discount || ""} onChange={(e) => setDiscount(Number(e.target.value))} placeholder="Discount ৳" aria-label="Discount" />
              <input className="input col-span-3" value={discountReason} onChange={(e) => setDiscountReason(e.target.value)} placeholder="Reason, e.g. regular mechanic" maxLength={120} aria-label="Discount reason" />
              {maxDiscountPct !== null && subtotal > 0 && <p className="col-span-5 -mt-1 text-xs text-zinc-500">You can give up to {tk(Math.floor(subtotal * maxDiscountPct / 100))}</p>}
            </div>
          ))}

          {/* Payment */}
          {lines.length > 0 && (
            <div className="space-y-2">
              {dealer && (
                <div className="flex gap-1.5">
                  <Chip on={payMode === "full"} onClick={() => setPayMode("full")}>Paid full</Chip>
                  <Chip on={payMode === "part"} onClick={() => { setPayMode("part"); if (!partPaid) setPartPaid(Math.round(total / 2)); }}>Part paid</Chip>
                  <Chip on={payMode === "credit"} onClick={() => setPayMode("credit")}>All baki</Chip>
                </div>
              )}
              {!(dealer && payMode === "credit") && (
                <div className="flex gap-1">{METHODS.map(([m, l]) => <Chip key={m} on={method === m} onClick={() => setMethod(m)}>{l}</Chip>)}</div>
              )}
              {dealer && payMode === "part" && (
                <label className="flex items-center gap-2 text-sm"><span className="flex-1 text-zinc-600">Paid now</span>
                  <input className="input w-32 text-right" type="number" min={0} max={total} value={partPaid || ""} onChange={(e) => setPartPaid(Number(e.target.value))} /></label>
              )}
              {!dealer && method === "CASH" && (
                <label className="flex items-center gap-2 text-sm"><span className="flex-1 text-zinc-600">Cash received</span>
                  <input className="input w-28 text-right" type="number" value={received || ""} onChange={(e) => setReceived(Number(e.target.value))} placeholder="optional" />
                  {received > 0 && <span className={`w-24 text-right ${received >= total ? "font-semibold text-emerald-600" : "text-red-600"}`}>Change {tk(received - total)}</span>}</label>
              )}
              {dealer && due > 0 && (
                <div className={`rounded-lg px-3 py-2 text-sm ${overBy > 0.001 ? "bg-amber-50 text-amber-900 ring-1 ring-amber-200" : "bg-zinc-50 text-zinc-700"}`}>
                  <div className="flex justify-between"><span>Baki on this sale</span><b>{tk(due)}</b></div>
                  <div className="flex justify-between text-xs"><span>Dealer will owe</span><span>{tk(after)}</span></div>
                  {overBy > 0.001 && <div className="mt-1 text-xs"><TriangleAlert size={12} className="mr-1 inline" />{dealer.limit ? `${tk(overBy)} over the credit limit.` : "This dealer has no credit."}
                    {canOverLimit ? <label className="mt-1 flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={overLimit} onChange={(e) => setOverLimit(e.target.checked)} /> Allow anyway</label> : " Take more money now, or ask a manager."}</div>}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Always-visible footer */}
        <div className="space-y-2 border-t border-zinc-100 p-4">
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <div className="space-y-0.5 text-sm">
            {dealer && retailTotal > subtotal && <div className="flex justify-between text-emerald-700"><span>Dealer saves</span><span>{tk(retailTotal - subtotal)}</span></div>}
            {disc > 0 && <div className="flex justify-between text-zinc-600"><span>Discount</span><span>− {tk(disc)}</span></div>}
            <div className="flex items-baseline justify-between"><span className="font-medium">Total <span className="text-xs font-normal text-zinc-500">{lines.reduce((a, l) => a + l.qty, 0)} items</span></span><span className="text-2xl font-bold">{tk(total)}</span></div>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-ghost px-3" aria-label="Clear cart" title="Clear" onClick={() => { setCart({}); setDiscount(0); setDiscountReason(""); setShowDisc(false); setCust(""); setCname(""); setAddr(""); setReceived(0); setPayMode("full"); setPartPaid(0); setOverLimit(false); searchRef.current?.focus(); }}><Trash2 size={16} /></button>
            <button type="button" className="btn flex-1 py-3 text-base" disabled={!lines.length || pending || blockedCredit} onClick={checkout}>
              <CircleCheck size={18} /> {pending ? "Saving…" : dealer && due > 0 ? (paid > 0 ? `Done · ${tk(paid)} paid, ${tk(due)} baki` : `Done · ${tk(due)} baki`) : `Done · ${tk(total)}`}
            </button>
          </div>
          <select className="w-full border-0 bg-transparent p-0 text-xs text-zinc-500 focus:ring-0" value={printAs} onChange={(e) => choosePrint(e.target.value as typeof printAs)} aria-label="After sale">
            {PRINTS.map(([v, l]) => <option key={v} value={v}>After sale: {l}</option>)}
          </select>
        </div>
      </aside>
    </div>
  );
}
