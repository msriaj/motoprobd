"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X, ListPlus, Save, PackageCheck } from "lucide-react";
import { submitPurchase } from "../actions";
import { ProductPicker } from "@/components/admin/ProductPicker";

type Prod = { id: string; name: string; sku: string; costPrice: number; stock: number; reorderLevel: number; brand?: string; category?: string };
type Line = { productId: string; qty: number; unitCost: number };

/** `lowStock` feeds the "add all low-stock items" button; other products are found with the search picker. */
export function PurchaseForm({ suppliers, lowStock, defaultSupplier }: { suppliers: { id: string; name: string }[]; lowStock: Prod[]; defaultSupplier?: string }) {
  const router = useRouter();
  const [supplierId, setSupplierId] = useState(defaultSupplier ?? "");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [known, setKnown] = useState<Map<string, Prod>>(() => new Map(lowStock.map((p) => [p.id, p])));
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const byId = known;

  function addLine(p: Prod) {
    if (lines.some((l) => l.productId === p.id)) return;
    setKnown((m) => new Map(m).set(p.id, p));
    setLines((ls) => [...ls, { productId: p.id, qty: Math.max(p.reorderLevel * 2 - p.stock, 1), unitCost: p.costPrice }]);
  }
  function addLowStock() {
    const add = lowStock.filter((p) => p.stock <= p.reorderLevel && !lines.some((l) => l.productId === p.id))
      .map((p) => ({ productId: p.id, qty: Math.max(p.reorderLevel * 2 - p.stock, 1), unitCost: p.costPrice }));
    setLines([...lines, ...add]);
  }
  const upd = (i: number, k: "qty" | "unitCost", v: number) => setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const total = lines.reduce((s, l) => s + l.qty * l.unitCost, 0);

  function save(receiveNow: boolean) {
    setError("");
    start(async () => {
      const r = await submitPurchase({ supplierId, note, items: lines, receiveNow });
      if (!r.ok) setError(r.error); else router.push(`/admin/purchases/${r.id}`);
    });
  }

  return (
    <div className="card space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        <div><label className="label">Supplier *</label>
          <select className="input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
            <option value="">— choose —</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select></div>
        <div><label className="label">Note / supplier invoice no.</label><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></div>
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="min-w-[280px] flex-1"><ProductPicker onPick={addLine} exclude={lines.map((l) => l.productId)} placeholder="Add product: name, SKU, brand, bike or scan barcode…" /></div>
        <button type="button" className="btn-ghost" onClick={addLowStock} disabled={!lowStock.length}><ListPlus size={16} /> Add all low-stock items ({lowStock.length})</button>
      </div>
      <table className="tbl"><thead><tr><th>Product</th><th>Current stock</th><th>Qty</th><th>Unit cost ৳</th><th className="text-right">Amount</th><th></th></tr></thead><tbody>
        {lines.map((l, i) => { const p = byId.get(l.productId)!; return (
          <tr key={l.productId}><td>{p.name}<div className="text-xs text-zinc-500"><span className="font-mono">{p.sku}</span>{p.brand ? ` · ${p.brand}` : ""}</div></td><td>{p.stock}</td>
            <td><input className="input w-24" type="number" min={1} value={l.qty} onChange={(e) => upd(i, "qty", Math.floor(Number(e.target.value)))} /></td>
            <td><input className="input w-28" type="number" min={0} step="0.01" value={l.unitCost} onChange={(e) => upd(i, "unitCost", Number(e.target.value))} /></td>
            <td className="text-right">৳{(l.qty * l.unitCost).toLocaleString()}</td>
            <td><button type="button" className="rounded-md p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600" onClick={() => setLines(lines.filter((_, j) => j !== i))}><X size={16} /></button></td></tr>); })}
        {!lines.length && <tr><td colSpan={6} className="text-zinc-500">No items yet.</td></tr>}
      </tbody></table>
      <div className="text-right text-lg font-bold">Total: ৳{total.toLocaleString()}</div>
      {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost" disabled={pending || !lines.length} onClick={() => save(false)}><Save size={16} /> Save as ordered</button>
        <button type="button" className="btn" disabled={pending || !lines.length} onClick={() => save(true)}><PackageCheck size={16} /> Save & receive goods now</button>
      </div>
    </div>
  );
}
