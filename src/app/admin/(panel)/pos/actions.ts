"use server";
import { requireUser } from "@/lib/auth";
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
