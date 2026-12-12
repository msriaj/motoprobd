"use server";
import { revalidatePath } from "next/cache";
import { requireUser, MANAGERS } from "@/lib/auth";
import { back, errMsg } from "@/lib/flash";
import { createPurchase, receivePurchase, cancelPurchase, paySupplier } from "@/lib/services/purchases";
import { db } from "@/lib/db";
import { parseDhakaDate } from "@/lib/format";

export type PurchaseInput = {
  supplierId: string; supplierRef: string; invoiceDate: string; note: string; discount: number; extraCost: number;
  items: { productId: string; qty: number; unitCost: number }[]; receiveNow: boolean;
  payNow: number; payFromId: string;
};

export async function submitPurchase(input: PurchaseInput) {
  const user = await requireUser(MANAGERS);
  try {
    if (input.payNow > 0 && !input.receiveNow) throw new Error("Pay now is only possible when you receive the goods now");
    if (input.payNow > 0 && !input.payFromId) throw new Error("Choose which account the payment came from");
    const total = input.items.reduce((s, i) => s + i.qty * i.unitCost, 0) - input.discount + input.extraCost;
    if (input.payNow > total + 0.005) throw new Error("Payment is more than the purchase total");
    const po = await createPurchase({ ...input, invoiceDate: input.invoiceDate ? parseDhakaDate(input.invoiceDate, new Date()) : undefined });
    if (input.receiveNow) await receivePurchase(po.id, user.id);
    if (input.receiveNow && input.payNow > 0) {
      await paySupplier({ supplierId: po.supplierId, amount: input.payNow, accountId: input.payFromId, note: `For ${po.purchaseNo}${input.supplierRef ? ` (${input.supplierRef})` : ""}` }, user.id);
    }
    revalidatePath("/admin/purchases");
    return { ok: true as const, id: po.id };
  } catch (e) {
    return { ok: false as const, error: errMsg(e) };
  }
}

export async function receive(id: string) {
  const user = await requireUser(MANAGERS);
  let err = "";
  try { await receivePurchase(id, user.id); } catch (e) { err = errMsg(e); }
  if (err) back(`/admin/purchases/${id}`, { err });
  back(`/admin/purchases/${id}`, { ok: "Goods received — stock updated" });
}

export async function cancel(id: string) {
  await requireUser(MANAGERS);
  let err = "";
  try { await cancelPurchase(id); } catch (e) { err = errMsg(e); }
  if (err) back(`/admin/purchases/${id}`, { err });
  back(`/admin/purchases/${id}`, { ok: "Purchase cancelled" });
}

/** Quick-add a supplier from the purchase form. */
export async function quickAddSupplier(name: string, phone: string) {
  await requireUser(MANAGERS);
  const n = name.trim();
  if (n.length < 2) return { ok: false as const, error: "Supplier name is required" };
  const dup = await db.supplier.findFirst({ where: { name: { equals: n, mode: "insensitive" } } });
  if (dup) return { ok: true as const, supplier: { id: dup.id, name: dup.name, phone: dup.phone, due: Number(dup.balanceDue) } };
  const s = await db.supplier.create({ data: { name: n, phone: phone.trim().slice(0, 20) } });
  return { ok: true as const, supplier: { id: s.id, name: s.name, phone: s.phone, due: 0 } };
}
