"use client";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X, ListPlus, Save, PackageCheck, Plus, TriangleAlert } from "lucide-react";
import { submitPurchase, quickAddSupplier } from "../actions";
import { ProductPicker } from "@/components/admin/ProductPicker";

type Prod = { id: string; name: string; sku: string; brand?: string; costPrice: number; salePrice: number; stock: number; reorderLevel: number; image?: string | null };
type Line = { productId: string; qty: number; unitCost: number };
type Supplier = { id: string; name: string; phone: string; due: number };

const tk = (n: number) => "৳" + (Math.round(n * 100) / 100).toLocaleString("en-IN");
const DRAFT = "motopro_purchase_draft";
const today = () => new Date(Date.now() + 6 * 3600_000).toISOString().slice(0, 10); // Dhaka date

export function PurchaseForm({ suppliers: initialSuppliers, lowStock, accounts, defaultSupplier }: {
  suppliers: Supplier[]; lowStock: Prod[]; accounts: { id: string; name: string }[]; defaultSupplier?: string;
}) {
  const router = useRouter();
  const [suppliers, setSuppliers] = useState(initialSuppliers);
  const [supplierId, setSupplierId] = useState(defaultSupplier ?? "");
  const [supplierQ, setSupplierQ] = useState(() => initialSuppliers.find((s) => s.id === defaultSupplier)?.name ?? "");
  const [supOpen, setSupOpen] = useState(false);
  const [newSup, setNewSup] = useState<{ name: string; phone: string } | null>(null);
  const [supplierRef, setSupplierRef] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(today());
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [known, setKnown] = useState<Map<string, Prod>>(() => new Map(lowStock.map((p) => [p.id, p])));
  const [discount, setDiscount] = useState(0);
  const [extraCost, setExtraCost] = useState(0);
  const [payNow, setPayNow] = useState(0);
  const [payFromId, setPayFromId] = useState(accounts[0]?.id ?? "");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [restored, setRestored] = useState(false);
  const qtyRefs = useRef(new Map<string, HTMLInputElement>());

  // Keep an unfinished purchase on this computer, so a reload or a mistake doesn't lose it.
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT) ?? "null");
      if (d?.lines?.length) {
        setLines(d.lines); setKnown(new Map(d.known)); setSupplierId(d.supplierId ?? ""); setSupplierQ(d.supplierQ ?? "");
        setSupplierRef(d.supplierRef ?? ""); setNote(d.note ?? ""); setDiscount(d.discount ?? 0); setExtraCost(d.extraCost ?? 0); setRestored(true);
      }
    } catch { /* ignore a broken draft */ }
  }, []);
  useEffect(() => {
    if (!lines.length) { localStorage.removeItem(DRAFT); return; }
    const used = [...known].filter(([id]) => lines.some((l) => l.productId === id));
    localStorage.setItem(DRAFT, JSON.stringify({ lines, known: used, supplierId, supplierQ, supplierRef, note, discount, extraCost }));
  }, [lines, known, supplierId, supplierQ, supplierRef, note, discount, extraCost]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (lines.length && !pending) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [lines.length, pending]);

  const supplier = suppliers.find((s) => s.id === supplierId);
  const supMatches = useMemo(() => {
    const q = supplierQ.trim().toLowerCase();
    return suppliers.filter((s) => !q || s.name.toLowerCase().includes(q) || s.phone.includes(q)).slice(0, 12);
  }, [supplierQ, suppliers]);

  function addLine(p: Prod) {
    if (lines.some((l) => l.productId === p.id)) { qtyRefs.current.get(p.id)?.focus(); return; }
    setKnown((m) => new Map(m).set(p.id, p));
    setLines((ls) => [...ls, { productId: p.id, qty: Math.max(p.reorderLevel * 2 - p.stock, 1), unitCost: p.costPrice || 0 }]);
    setTimeout(() => qtyRefs.current.get(p.id)?.select(), 50);
  }
  function addLowStock() {
    const add = lowStock.filter((p) => !lines.some((l) => l.productId === p.id))
      .map((p) => ({ productId: p.id, qty: Math.max(p.reorderLevel * 2 - p.stock, 1), unitCost: p.costPrice || 0 }));
    setLines([...lines, ...add]);
  }
  const upd = (i: number, k: "qty" | "unitCost", v: number) => setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)));

  const itemsTotal = lines.reduce((s, l) => s + l.qty * l.unitCost, 0);
  const units = lines.reduce((s, l) => s + l.qty, 0);
  const total = Math.max(itemsTotal - discount + extraCost, 0);
  const adj = itemsTotal > 0 ? (extraCost - discount) / itemsTotal : 0; // share of discount/extra per ৳ of item value
  const missingCost = lines.filter((l) => !(l.unitCost > 0)).length;

  async function createSupplier() {
    if (!newSup) return;
    const r = await quickAddSupplier(newSup.name, newSup.phone);
    if (!r.ok) { setError(r.error); return; }
    setSuppliers((s) => (s.some((x) => x.id === r.supplier.id) ? s : [...s, r.supplier].sort((a, b) => a.name.localeCompare(b.name))));
    setSupplierId(r.supplier.id); setSupplierQ(r.supplier.name); setNewSup(null); setSupOpen(false); setError("");
  }

  function save(receiveNow: boolean) {
    setError("");
    if (!supplierId) { setError("Choose a supplier"); return; }
    if (missingCost) { setError(`${missingCost} item(s) have no cost — enter what you paid per piece`); return; }
    start(async () => {
      const r = await submitPurchase({ supplierId, supplierRef, invoiceDate, note, discount, extraCost, items: lines, receiveNow, payNow: receiveNow ? payNow : 0, payFromId });
      if (!r.ok) { setError(r.error); return; }
      localStorage.removeItem(DRAFT);
      router.push(`/admin/purchases/${r.id}`);
    });
  }
  function clearAll() { if (confirm("Clear this purchase?")) { setLines([]); setDiscount(0); setExtraCost(0); setPayNow(0); setNote(""); setSupplierRef(""); setRestored(false); } }

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        {restored && <div className="flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Your unfinished purchase was restored.<button type="button" className="underline" onClick={clearAll}>Start over</button></div>}

        <section className="card space-y-3">
          <h2 className="font-semibold">Supplier & invoice</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="relative md:col-span-1">
              <label className="label" htmlFor="po-sup">Supplier *</label>
              <input id="po-sup" className="input" value={supplierQ} autoComplete="off" placeholder="Search supplier…"
                onChange={(e) => { setSupplierQ(e.target.value); setSupplierId(""); setSupOpen(true); }} onFocus={() => setSupOpen(true)} onBlur={() => setTimeout(() => setSupOpen(false), 150)} />
              {supOpen && (
                <div className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-zinc-200 bg-white shadow-xl">
                  {supMatches.map((s) => (
                    <button key={s.id} type="button" className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-zinc-50"
                      onMouseDown={(e) => { e.preventDefault(); setSupplierId(s.id); setSupplierQ(s.name); setSupOpen(false); }}>
                      <span className="truncate">{s.name}{s.phone && <span className="text-xs text-zinc-500"> · {s.phone}</span>}</span>
                      {s.due > 0 && <span className="shrink-0 text-xs text-amber-700">owe {tk(s.due)}</span>}
                    </button>
                  ))}
                  <button type="button" className="flex w-full items-center gap-2 border-t border-zinc-100 px-3 py-2 text-left text-sm text-[#0078cf] hover:bg-zinc-50"
                    onMouseDown={(e) => { e.preventDefault(); setNewSup({ name: supplierQ, phone: "" }); setSupOpen(false); }}>
                    <Plus size={14} /> Add new supplier{supplierQ && ` "${supplierQ}"`}
                  </button>
                </div>
              )}
              {supplier && <p className="mt-1 text-xs text-zinc-500">{supplier.due > 0 ? `You already owe ${tk(supplier.due)}` : "Nothing owed"}</p>}
            </div>
            <div><label className="label" htmlFor="po-ref">Supplier invoice / challan no.</label><input id="po-ref" className="input" value={supplierRef} onChange={(e) => setSupplierRef(e.target.value)} placeholder="e.g. INV-2231" maxLength={60} /></div>
            <div><label className="label" htmlFor="po-date">Invoice date</label><input id="po-date" className="input" type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} /></div>
          </div>
          {newSup && (
            <div className="flex flex-wrap items-end gap-2 rounded-lg bg-zinc-50 p-3">
              <div className="flex-1"><label className="label" htmlFor="ns-name">New supplier name</label><input id="ns-name" className="input" value={newSup.name} onChange={(e) => setNewSup({ ...newSup, name: e.target.value })} autoFocus /></div>
              <div className="flex-1"><label className="label" htmlFor="ns-phone">Phone</label><input id="ns-phone" className="input" value={newSup.phone} onChange={(e) => setNewSup({ ...newSup, phone: e.target.value })} placeholder="01XXXXXXXXX" /></div>
              <button type="button" className="btn-dark" onClick={createSupplier}>Add supplier</button>
              <button type="button" className="btn-ghost" onClick={() => setNewSup(null)}>Cancel</button>
            </div>
          )}
        </section>

        <section className="card space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-[280px] flex-1"><ProductPicker onPick={addLine} exclude={lines.map((l) => l.productId)} placeholder="Add product: name, SKU, brand, bike or scan barcode…" /></div>
            <button type="button" className="btn-ghost" onClick={addLowStock} disabled={!lowStock.length}><ListPlus size={16} /> Add low-stock items ({lowStock.length})</button>
          </div>
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Product</th><th className="text-right">In stock</th><th>Qty</th><th>Cost / piece</th><th className="text-right">Amount</th><th className="text-right">Sells at</th><th></th></tr></thead>
              <tbody>
                {lines.map((l, i) => {
                  const p = known.get(l.productId)!;
                  const real = l.unitCost * (1 + adj);
                  const margin = p.salePrice > 0 && real > 0 ? Math.round(((p.salePrice - real) / p.salePrice) * 100) : null;
                  return (
                    <tr key={l.productId}>
                      <td className="min-w-[200px]"><div className="font-medium">{p.name}</div><div className="text-xs text-zinc-500"><span className="font-mono">{p.sku}</span>{p.brand ? ` · ${p.brand}` : ""}</div></td>
                      <td className="text-right text-sm">{p.stock}</td>
                      <td><input ref={(el) => { if (el) qtyRefs.current.set(p.id, el); else qtyRefs.current.delete(p.id); }} className="input w-20" type="number" min={1} value={l.qty} aria-label={`Quantity of ${p.name}`}
                        onChange={(e) => upd(i, "qty", Math.max(0, Math.floor(Number(e.target.value))))} /></td>
                      <td>
                        <input className={`input w-28 ${l.unitCost > 0 ? "" : "border-red-300"}`} type="number" min={0} step="0.01" value={l.unitCost || ""} placeholder="৳" aria-label={`Cost of ${p.name}`}
                          onChange={(e) => upd(i, "unitCost", Number(e.target.value))} />
                        {p.costPrice > 0 && <div className="mt-0.5 text-[11px] text-zinc-500">last {tk(p.costPrice)}{l.unitCost > p.costPrice * 1.1 && <span className="text-amber-700"> · higher</span>}</div>}
                      </td>
                      <td className="text-right">{tk(l.qty * l.unitCost)}</td>
                      <td className="text-right text-xs">
                        <div>{tk(p.salePrice)}</div>
                        {margin !== null && <div className={margin < 10 ? "font-medium text-red-600" : "text-emerald-700"}>{margin}% margin</div>}
                      </td>
                      <td><button type="button" aria-label={`Remove ${p.name}`} className="rounded-md p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600" onClick={() => setLines(lines.filter((_, j) => j !== i))}><X size={16} /></button></td>
                    </tr>
                  );
                })}
                {!lines.length && <tr><td colSpan={7} className="py-6 text-center text-zinc-500">Search above or scan a barcode to add items.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card"><label className="label" htmlFor="po-note">Note</label><input id="po-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything to remember about this purchase" maxLength={300} /></section>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
        <section className="card space-y-2 text-sm">
          <h2 className="font-semibold">Summary</h2>
          <div className="flex justify-between"><span>{lines.length} items · {units} pieces</span><span>{tk(itemsTotal)}</span></div>
          <label className="flex items-center justify-between gap-2"><span>Discount from supplier</span><input className="input w-28 py-1 text-right" type="number" min={0} step="0.01" value={discount || ""} placeholder="0" onChange={(e) => setDiscount(Math.max(0, Number(e.target.value)))} /></label>
          <label className="flex items-center justify-between gap-2"><span>Transport / other cost</span><input className="input w-28 py-1 text-right" type="number" min={0} step="0.01" value={extraCost || ""} placeholder="0" onChange={(e) => setExtraCost(Math.max(0, Number(e.target.value)))} /></label>
          {(discount > 0 || extraCost > 0) && <p className="text-[11px] text-zinc-500">Shared over the items by value, so each piece&apos;s cost (and margin) includes it.</p>}
          <div className="flex justify-between border-t border-zinc-200 pt-2 text-base font-semibold"><span>Total</span><span>{tk(total)}</span></div>
        </section>

        <section className="card space-y-2 text-sm">
          <h2 className="font-semibold">Pay now <span className="font-normal text-zinc-500">(optional)</span></h2>
          <div className="flex gap-2">
            <input className="input" type="number" min={0} step="0.01" value={payNow || ""} placeholder="Amount paid ৳" aria-label="Amount paid now" onChange={(e) => setPayNow(Math.max(0, Number(e.target.value)))} />
            <button type="button" className="btn-ghost whitespace-nowrap" onClick={() => setPayNow(Math.round(total * 100) / 100)} disabled={!total}>Full</button>
          </div>
          <select className="input" value={payFromId} onChange={(e) => setPayFromId(e.target.value)} aria-label="Paid from">
            {accounts.map((a) => <option key={a.id} value={a.id}>Paid from: {a.name}</option>)}
          </select>
          <p className="text-xs text-zinc-500">{payNow > 0 ? `Still owed after this: ${tk(Math.max(total - payNow, 0))}` : "Leave empty if you will pay later (it's added to what you owe)."}</p>
        </section>

        {error && <p className="flex gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"><TriangleAlert size={16} className="mt-0.5 shrink-0" />{error}</p>}
        <div className="space-y-2">
          <button type="button" className="btn-dark w-full py-2.5" disabled={pending || !lines.length} onClick={() => save(true)}><PackageCheck size={16} /> Receive goods now</button>
          <button type="button" className="btn-ghost w-full" disabled={pending || !lines.length} onClick={() => save(false)}><Save size={16} /> Save as ordered (not arrived yet)</button>
          {lines.length > 0 && <button type="button" className="w-full text-xs text-zinc-500 underline" onClick={clearAll}>Clear</button>}
        </div>
      </aside>
    </div>
  );
}
