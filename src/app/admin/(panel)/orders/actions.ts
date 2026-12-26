"use server";
import { OrderStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { requireUser, MANAGERS } from "@/lib/auth";
import { db } from "@/lib/db";
import { back, errMsg } from "@/lib/flash";
import { setOrderStatus, needsManager } from "@/lib/services/orders";
import { cancelReasonText } from "@/lib/cancel-reasons";

const DONE: Partial<Record<OrderStatus, string>> = { CANCELLED: "cancelled", RETURNED: "marked returned — stock is back and a credit note was issued" };

export async function changeOrderStatus(id: string, fd: FormData) {
  const user = await requireUser();
  const to = String(fd.get("to")) as OrderStatus;
  let err = "";
  try {
    if (!Object.values(OrderStatus).includes(to)) throw new Error("Invalid status");
    const o = await db.order.findUniqueOrThrow({ where: { id }, select: { status: true, paymentStatus: true } });
    if (needsManager(o.status, to, o.paymentStatus === "PAID") && !MANAGERS.includes(user.role))
      throw new Error("Only a manager can cancel a confirmed or paid order, or book a returned parcel.");
    await setOrderStatus(id, to, user.id, {
      refundMethod: String(fd.get("refundMethod") ?? "") || undefined,
      courierLoss: Number(fd.get("courierLoss")) || 0,
      reason: to === "CANCELLED" ? cancelReasonText(String(fd.get("reasonPick") ?? ""), String(fd.get("reason") ?? "")) : String(fd.get("reason") ?? ""),
      notifyCustomer: fd.get("notify") === "on",
    });
  } catch (e) { err = errMsg(e); }
  if (err) back(`/admin/orders/${id}`, { err });
  revalidatePath("/admin/orders");
  back(`/admin/orders/${id}`, { ok: `Order ${DONE[to] ?? `marked ${to.toLowerCase()}`}` });
}
