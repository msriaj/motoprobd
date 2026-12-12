"use server";
import { db } from "@/lib/db";
import { errMsg } from "@/lib/flash";
import { toNum } from "@/lib/format";
import { placeOrder, type CheckoutInput } from "@/lib/services/orders";
import { initPayment, sslConfigured } from "@/lib/sslcommerz";
import { hit, clientIp } from "@/lib/ratelimit";

export async function placeOrderAction(input: CheckoutInput): Promise<{ ok: true; redirect: string } | { ok: false; error: string }> {
  try {
    const ip = await clientIp();
    const a = hit(`order-ip:${ip}`, 8, 60 * 60_000), b = hit(`order-phone:${String(input?.phone ?? "")}`, 4, 60 * 60_000);
    if (!a.ok || !b.ok) throw new Error(`Too many orders in a short time. Please call us or try again in ${Math.max(a.retryInMin, b.retryInMin)} minutes.`);
    if (input.paymentMethod === "SSLCOMMERZ" && !sslConfigured()) throw new Error("Online payment is not available yet. Please choose Cash on Delivery.");
    const order = await placeOrder(input);
    if (order.paymentMethod === "COD") return { ok: true, redirect: `/order/${order.id}?new=1` };
    const items = await db.orderItem.aggregate({ where: { orderId: order.id }, _sum: { qty: true } });
    try {
      const url = await initPayment({
        tranId: order.tranId!, total: toNum(order.total), name: order.name, email: order.email, phone: order.phone,
        address: order.address, area: order.area, itemCount: items._sum.qty ?? 1, orderNo: order.orderNo,
      });
      return { ok: true, redirect: url };
    } catch (e) {
      await db.order.update({ where: { id: order.id }, data: { paymentStatus: "FAILED" } });
      throw new Error(`Payment gateway error: ${errMsg(e)}. Your order ${order.orderNo} is saved — choose Cash on Delivery or try again.`);
    }
  } catch (e) {
    return { ok: false, error: errMsg(e) };
  }
}
