"use server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { errMsg } from "@/lib/flash";
import { createPosSale, type PosSaleInput } from "@/lib/services/sales";
import { revalidatePath } from "next/cache";

export async function submitSale(input: PosSaleInput): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const user = await requireUser();
  try {
    const sale = await createPosSale(input, user.id, user.role);
    revalidatePath("/admin");
    return { ok: true, id: sale.id };
  } catch (e) {
    return { ok: false, error: errMsg(e) };
  }
}

/** POS: a returning customer's saved name and address, looked up by phone. Dealers are left out (they're picked as dealers). */
export async function findCustomer(phone: string): Promise<{ name: string; address: string; isDealer: boolean } | null> {
  await requireUser();
  if (!/^01\d{9}$/.test(phone)) return null;
  const c = await db.customer.findUnique({ where: { phone }, select: { name: true, address: true, isDealer: true } });
  return c;
}

export type CustomerHit = { name: string; phone: string; address: string };

/** POS customer box: saved retail customers matching a name, phone or address (dealers are listed separately). */
export async function searchCustomers(q: string): Promise<CustomerHit[]> {
  await requireUser();
  const t = q.trim();
  if (t.length < 2) return [];
  return db.customer.findMany({
    where: { isDealer: false, OR: [{ name: { contains: t, mode: "insensitive" } }, { phone: { contains: t } }, { address: { contains: t, mode: "insensitive" } }] },
    orderBy: { createdAt: "desc" }, take: 6, select: { name: true, phone: true, address: true },
  });
}
