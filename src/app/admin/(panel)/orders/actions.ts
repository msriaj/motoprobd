"use server";
import { OrderStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { back, errMsg } from "@/lib/flash";
import { setOrderStatus } from "@/lib/services/orders";

export async function changeOrderStatus(id: string, fd: FormData) {
  const user = await requireUser();
  const to = String(fd.get("to")) as OrderStatus;
  let err = "";
  try {
    if (!Object.values(OrderStatus).includes(to)) throw new Error("Invalid status");
    await setOrderStatus(id, to, user.id);
  } catch (e) { err = errMsg(e); }
  if (err) back(`/admin/orders/${id}`, { err });
  revalidatePath("/admin/orders");
  back(`/admin/orders/${id}`, { ok: `Order marked ${to.toLowerCase()}` });
}
