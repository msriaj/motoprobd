"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { back, errMsg } from "@/lib/flash";
import { saveTier, deleteTier, saveDealer, removeDealer, receiveDealerPayment, type DealerInput } from "@/lib/services/dealers";

const field = (fd: FormData) => Object.fromEntries(fd) as unknown as DealerInput;

export async function saveTierAction(fd: FormData) {
  await requireUser(MANAGERS);
  const id = String(fd.get("id") ?? "") || null;
  let err = "";
  try { await saveTier(id, { name: fd.get("name"), discountPct: fd.get("discountPct") }); } catch (e) { err = errMsg(e); }
  if (err) back("/admin/dealers/tiers", { err: err.includes("Unique") ? "A tier with this name already exists" : err });
  revalidatePath("/admin/pos");
  back("/admin/dealers/tiers", { ok: "Tier saved" });
}

export async function deleteTierAction(id: string) {
  await requireUser(MANAGERS);
  let err = "";
  try { await deleteTier(id); } catch (e) { err = errMsg(e); }
  if (err) back("/admin/dealers/tiers", { err });
  back("/admin/dealers/tiers", { ok: "Tier deleted" });
}

export async function createDealerAction(fd: FormData) {
  const user = await requireUser(MANAGERS);
  let id = "", err = "";
  try { id = (await saveDealer(null, field(fd), user.id)).id; } catch (e) { err = errMsg(e); }
  if (err) back("/admin/dealers/new", { err });
  revalidatePath("/admin/pos");
  redirect(`/admin/dealers/${id}?ok=Dealer+added`);
}

export async function updateDealerAction(id: string, fd: FormData) {
  const user = await requireUser(MANAGERS);
  let err = "";
  try { await saveDealer(id, field(fd), user.id); } catch (e) { err = errMsg(e); }
  if (err) back(`/admin/dealers/${id}`, { err });
  revalidatePath("/admin/pos");
  back(`/admin/dealers/${id}`, { ok: "Dealer saved" });
}

export async function removeDealerAction(id: string) {
  await requireUser(MANAGERS);
  let err = "";
  try { await removeDealer(id); } catch (e) { err = errMsg(e); }
  if (err) back(`/admin/dealers/${id}`, { err });
  revalidatePath("/admin/pos");
  back("/admin/dealers", { ok: "No longer a dealer (kept as a retail customer)" });
}

/** Any staff member can take a dealer's payment at the counter. */
export async function receivePaymentAction(id: string, fd: FormData) {
  const user = await requireUser();
  let err = "";
  try {
    await receiveDealerPayment({ customerId: id, amount: fd.get("amount") as string, accountId: String(fd.get("accountId") ?? ""), note: String(fd.get("note") ?? "") }, user.id);
  } catch (e) { err = errMsg(e); }
  if (err) back(`/admin/dealers/${id}`, { err });
  back(`/admin/dealers/${id}`, { ok: "Payment received" });
}

/** One click: the usual three tiers, so a new shop can start adding dealers right away. */
export async function starterTiersAction() {
  await requireUser(MANAGERS);
  if (!(await db.dealerTier.count())) {
    await db.dealerTier.createMany({ data: [{ name: "Garage", discountPct: 20 }, { name: "Dealer", discountPct: 30 }, { name: "Big dealer", discountPct: 40 }] });
  }
  revalidatePath("/admin/pos");
  back("/admin/dealers/new", { ok: "Starter tiers added. You can change them any time under Price tiers." });
}
