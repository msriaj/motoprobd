import { z } from "zod";
import type { OrderStatus } from "@prisma/client";
import { db, type Tx } from "@/lib/db";
import { toNum } from "@/lib/format";
import { changeStock } from "./stock";
import { nextNumber } from "./numbering";

export const DELIVERY = { INSIDE_DHAKA: 70, OUTSIDE_DHAKA: 130 } as const;
export const FREE_DELIVERY_OVER = 5000;

export function deliveryCharge(area: string, subtotal: number) {
  if (subtotal >= FREE_DELIVERY_OVER) return 0;
  return area === "INSIDE_DHAKA" ? DELIVERY.INSIDE_DHAKA : DELIVERY.OUTSIDE_DHAKA;
}

export const checkoutSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(100),
  phone: z.string().trim().regex(/^01\d{9}$/, "Phone must be 11 digits starting with 01"),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  address: z.string().trim().min(5, "Enter full address").max(300),
  area: z.enum(["INSIDE_DHAKA", "OUTSIDE_DHAKA"]),
  note: z.string().trim().max(300).optional().default(""),
  paymentMethod: z.enum(["COD", "SSLCOMMERZ"]),
  items: z.array(z.object({ productId: z.string().min(1), qty: z.number().int().positive().max(50), size: z.string().trim().max(10).optional() })).min(1, "Cart is empty"),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

/** Creates a PENDING order. Stock is only deducted when the order is confirmed/paid. */
export async function placeOrder(input: CheckoutInput) {
  const data = checkoutSchema.parse(input);
  return db.$transaction(async (tx) => {
    const ids = [...new Set(data.items.map((i) => i.productId))];
    const products = await tx.product.findMany({ where: { id: { in: ids }, isActive: true } });
    if (products.length !== ids.length) throw new Error("Some items in your cart are no longer available");
    const byId = new Map(products.map((p) => [p.id, p]));
    const wanted = new Map<string, number>();
    for (const i of data.items) wanted.set(i.productId, (wanted.get(i.productId) ?? 0) + i.qty);
    for (const [id, qty] of wanted) {
      const p = byId.get(id)!;
      if (p.stock < qty) throw new Error(`Only ${p.stock} left of "${p.name}"`);
    }
    const lines = data.items.map((i) => {
      const p = byId.get(i.productId)!;
      const sizes = p.sizes.split(",").map((s) => s.trim()).filter(Boolean);
      if (sizes.length && (!i.size || !sizes.includes(i.size))) throw new Error(`Please choose a size for "${p.name}"`);
      return { productId: p.id, name: i.size ? `${p.name} (Size ${i.size})` : p.name, qty: i.qty, price: toNum(p.salePrice) };
    });
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const delivery = deliveryCharge(data.area, subtotal);

    const customer = await tx.customer.upsert({
      where: { phone: data.phone },
      update: { name: data.name, address: data.address, ...(data.email ? { email: data.email } : {}) },
      create: { phone: data.phone, name: data.name, address: data.address, email: data.email || null },
    });
    const orderNo = await nextNumber(tx, "ORD");
    return tx.order.create({
      data: {
        orderNo, customerId: customer.id, name: data.name, phone: data.phone, email: data.email || null,
        address: data.address, area: data.area, note: data.note ?? "",
        subtotal, deliveryCharge: delivery, total: subtotal + delivery,
        paymentMethod: data.paymentMethod,
        tranId: data.paymentMethod === "SSLCOMMERZ" ? `${orderNo}-${Date.now()}` : null,
        items: { create: lines },
      },
    });
  });
}

/** Deducts stock and books the ONLINE sale. Idempotent: safe if called twice (e.g. success + IPN). */
async function bookSale(tx: Tx, orderId: string, userId?: string | null) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: { include: { product: true } } } });
  if (order.saleId) return order;
  const invoiceNo = await nextNumber(tx, "INV");
  const sale = await tx.sale.create({
    data: {
      invoiceNo, channel: "ONLINE", customerId: order.customerId, customerName: order.name,
      subtotal: order.subtotal, discount: 0, deliveryCharge: order.deliveryCharge, total: order.total,
      paymentMethod: order.paymentMethod, cashierId: userId ?? null,
      items: { create: order.items.map((i) => ({ productId: i.productId, name: i.name, qty: i.qty, price: i.price, cost: i.product.costPrice })) },
    },
  });
  for (const i of order.items) {
    await changeStock(tx, { productId: i.productId, change: -i.qty, type: "ONLINE_ORDER", refId: order.id, note: order.orderNo, userId });
  }
  return tx.order.update({ where: { id: orderId }, data: { saleId: sale.id } });
}

/** Releases stock and removes the booked sale when a confirmed order is cancelled. */
async function unbookSale(tx: Tx, orderId: string, userId?: string | null) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  if (!order.saleId) return;
  for (const i of order.items) {
    await changeStock(tx, { productId: i.productId, change: i.qty, type: "RETURN", refId: order.id, note: `${order.orderNo} cancelled`, userId });
  }
  const saleId = order.saleId;
  await tx.order.update({ where: { id: orderId }, data: { saleId: null } });
  await tx.sale.delete({ where: { id: saleId } });
}

const FLOW: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};
export const nextStatuses = (s: OrderStatus) => FLOW[s];

export async function setOrderStatus(orderId: string, to: OrderStatus, userId: string) {
  return db.$transaction(async (tx) => {
    const o = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (!FLOW[o.status].includes(to)) throw new Error(`Cannot move order from ${o.status} to ${to}`);
    if (to === "CONFIRMED" || to === "SHIPPED" || to === "DELIVERED") await bookSale(tx, orderId, userId);
    if (to === "CANCELLED") await unbookSale(tx, orderId, userId);
    const paymentStatus = to === "DELIVERED" && o.paymentMethod === "COD" ? "PAID" : undefined;
    return tx.order.update({ where: { id: orderId }, data: { status: to, ...(paymentStatus ? { paymentStatus } : {}) } });
  });
}

/** Called after SSLCommerz validation succeeds. */
export async function markOrderPaid(tranId: string, valId: string, amount: number) {
  const o = await db.order.findUnique({ where: { tranId } });
  if (!o) throw new Error("Order not found");
  if (Math.abs(toNum(o.total) - amount) > 0.01) throw new Error("Paid amount does not match order total");
  // Step 1: record the payment on its own, so money received is never lost.
  await db.order.updateMany({ where: { id: o.id, paymentStatus: { not: "PAID" } }, data: { paymentStatus: "PAID", valId } });
  // Step 2: auto-confirm. If stock ran out meanwhile, it stays PENDING + PAID for staff to handle.
  try {
    await db.$transaction(async (tx) => {
      const cur = await tx.order.findUniqueOrThrow({ where: { id: o.id } });
      if (cur.status !== "PENDING") return;
      await bookSale(tx, o.id, null);
      await tx.order.update({ where: { id: o.id }, data: { status: "CONFIRMED" } });
    });
  } catch (e) {
    console.error(`Order ${o.orderNo} paid but could not auto-confirm:`, e);
  }
}

export async function markOrderPaymentFailed(tranId: string) {
  await db.order.updateMany({ where: { tranId, paymentStatus: "UNPAID" }, data: { paymentStatus: "FAILED" } });
}
