"use server";
import { revalidatePath } from "next/cache";
import { requireUser, MANAGERS } from "@/lib/auth";
import { back, errMsg } from "@/lib/flash";
import { createPurchase, receivePurchase, cancelPurchase } from "@/lib/services/purchases";

export async function submitPurchase(input: { supplierId: string; note: string; items: { productId: string; qty: number; unitCost: number }[]; receiveNow: boolean }) {
  const user = await requireUser(MANAGERS);
  try {
    const po = await createPurchase(input);
    if (input.receiveNow) await receivePurchase(po.id, user.id);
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
