import { z } from "zod";
import { randomUUID } from "node:crypto";
import type { OrderStatus } from "@prisma/client";
import { db, type Tx } from "@/lib/db";
import { toNum } from "@/lib/format";
import { changeStock } from "./stock";
import { nextNumber } from "./numbering";
import { returnWholeSale, REFUND_METHODS } from "./returns";
import { post, postSale, methodAccount, acct } from "./ledger";
import { createExpense } from "./expenses";
import { notifyOrder } from "@/lib/mail";
import { DISTRICTS, areaForDistrict } from "@/lib/districts";
import THANAS from "@/lib/thanas.json";

export const DELIVERY = { INSIDE_DHAKA: 70, OUTSIDE_DHAKA: 130, PICKUP: 0 } as const;
export const AREA_LABEL: Record<string, string> = { INSIDE_DHAKA: "Inside Dhaka", OUTSIDE_DHAKA: "Outside Dhaka", PICKUP: "Showroom pickup" };
/** Parts not in stock can be ordered "on request" (we source them), up to this many each. */
export const REQUEST_MAX = 5;
export const FREE_DELIVERY_OVER = 5000;

export function deliveryCharge(area: string, subtotal: number) {
  if (area === "PICKUP" || subtotal >= FREE_DELIVERY_OVER) return 0;
  return area === "INSIDE_DHAKA" ? DELIVERY.INSIDE_DHAKA : DELIVERY.OUTSIDE_DHAKA;
}

export const checkoutSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(100),
  phone: z.string().trim().regex(/^01\d{9}$/, "Phone must be 11 digits starting with 01"),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  address: z.string().trim().max(300).optional().default(""),
  // HOME = delivery; the server works out Inside/Outside Dhaka from the district (older clients may still send an area)
  area: z.enum(["HOME", "INSIDE_DHAKA", "OUTSIDE_DHAKA", "PICKUP"]),
  district: z.string().trim().max(40).optional().default(""),
  thana: z.string().trim().max(80).optional().default(""),
  note: z.string().trim().max(300).optional().default(""),
  paymentMethod: z.enum(["COD", "SSLCOMMERZ"]),
  items: z.array(z.object({ productId: z.string().min(1), qty: z.number().int().positive().max(50), size: z.string().trim().max(10).optional() })).min(1, "Cart is empty").max(50, "Too many different items in one order"),
});
export type CheckoutInput = z.input<typeof checkoutSchema>;

/** Creates a PENDING order. Stock is only deducted when the order is confirmed/paid. */
export async function placeOrder(input: CheckoutInput) {
  const order = await createOrder(input);
  // online payments notify staff once paid (markOrderPaid), so abandoned payments don't send mail
  if (order.paymentMethod === "COD") void notifyOrder("NEW", order.id);
  return order;
}

async function createOrder(input: CheckoutInput) {
  const data = checkoutSchema.parse(input);
  return db.$transaction(async (tx) => {
    const ids = [...new Set(data.items.map((i) => i.productId))];
    const products = await tx.product.findMany({ where: { id: { in: ids }, isActive: true } });
    if (products.length !== ids.length) throw new Error("Some items in your cart are no longer available");
    const byId = new Map(products.map((p) => [p.id, p]));
    const wanted = new Map<string, number>();
    for (const i of data.items) wanted.set(i.productId, (wanted.get(i.productId) ?? 0) + i.qty);
    const pickup = data.area === "PICKUP";
    if (!pickup) {
      if (!DISTRICTS.includes(data.district)) throw new Error("Choose your district");
      if (!((THANAS as unknown as Record<string, string[]>)[data.district] ?? []).includes(data.thana)) throw new Error("Choose your area / thana");
      if (data.address.length < 5) throw new Error("Enter your full address");
    }
    const area = pickup ? "PICKUP" : areaForDistrict(data.district);
    const address = pickup ? data.address || "Pickup from showroom" : [data.address, data.thana, data.district].join(", ");
    const requested: string[] = [];
    for (const [id, qty] of wanted) {
      const p = byId.get(id)!;
      if (p.stock <= 0) { // not on the shelf: order on request, we source it and call first
        if (qty > REQUEST_MAX) throw new Error(`You can order up to ${REQUEST_MAX} of "${p.name}" on request`);
        if (data.paymentMethod !== "COD") throw new Error("Parts on request are paid cash on delivery. Please choose Cash on Delivery.");
        requested.push(`${p.name} × ${qty}`);
      } else if (p.stock < qty) throw new Error(`Only ${p.stock} left of "${p.name}"`);
    }
    const lines = data.items.map((i) => {
      const p = byId.get(i.productId)!;
      const sizes = p.sizes.split(",").map((s) => s.trim()).filter(Boolean);
      if (sizes.length && (!i.size || !sizes.includes(i.size))) throw new Error(`Please choose a size for "${p.name}"`);
      if (!sizes.length && i.size) throw new Error(`"${p.name}" doesn't come in sizes`);
      return { productId: p.id, name: i.size ? `${p.name} (Size ${i.size})` : p.name, qty: i.qty, price: toNum(p.salePrice) };
    });
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const delivery = deliveryCharge(area, subtotal);

    // Anyone can type any phone number at checkout, so never overwrite a saved customer's details;
    // the order itself keeps the name/address typed for this delivery.
    const customer = await tx.customer.upsert({
      where: { phone: data.phone },
      update: {},
      create: { phone: data.phone, name: data.name, address: pickup ? "" : address, email: data.email || null },
    });
    const orderNo = await nextNumber(tx, "ORD");
    return tx.order.create({
      data: {
        orderNo, customerId: customer.id, name: data.name, phone: data.phone, email: data.email || null,
        address, area,
        // staff see which parts must be sourced before they can confirm the order
        note: [requested.length ? `ON REQUEST (source first): ${requested.join("; ")}` : "", data.note ?? ""].filter(Boolean).join(" | ").slice(0, 1000),
        subtotal, deliveryCharge: delivery, total: subtotal + delivery,
        paymentMethod: data.paymentMethod,
        tranId: data.paymentMethod === "SSLCOMMERZ" ? randomUUID() : null, // random: callbacks can't be guessed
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
    include: { items: true },
  });
  // Paid online → uses up the customer's advance; COD/unpaid → money is due (with the courier until settled).
  await postSale(tx, sale, order.paymentStatus === "PAID" ? "ADVANCE" : "COD_REC", userId);
  for (const i of order.items) {
    await changeStock(tx, { productId: i.productId, change: -i.qty, type: "ONLINE_ORDER", refId: order.id, note: order.orderNo, userId });
  }
  return tx.order.update({ where: { id: orderId }, data: { saleId: sale.id } });
}

const FLOW: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "RETURNED"], // a shipped parcel can't just be "cancelled": it's with the courier until it comes back
  DELIVERED: [], // later returns go through the invoice's Return screen
  CANCELLED: [],
  RETURNED: [],
};
export const nextStatuses = (s: OrderStatus) => FLOW[s];

/** Moves that only a manager/admin may do (they reverse booked revenue or involve refunds). */
export function needsManager(from: OrderStatus, to: OrderStatus, paid: boolean) {
  return to === "RETURNED" || (to === "CANCELLED" && (from !== "PENDING" || paid));
}

export type StatusOpts = { refundMethod?: string; courierLoss?: number; reason?: string; notifyCustomer?: boolean };

export async function setOrderStatus(orderId: string, to: OrderStatus, userId: string, opts: StatusOpts = {}) {
  const order = await moveOrder(orderId, to, userId, opts);
  if (to === "CONFIRMED" || to === "SHIPPED" || to === "DELIVERED" || (to === "CANCELLED" && opts.notifyCustomer !== false)) void notifyOrder(to, orderId);
  return order;
}

async function moveOrder(orderId: string, to: OrderStatus, userId: string, opts: StatusOpts) {
  return db.$transaction(async (tx) => {
    const o = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (!FLOW[o.status].includes(to)) throw new Error(`Cannot move order from ${o.status} to ${to}`);
    if (to === "CONFIRMED" || to === "SHIPPED" || to === "DELIVERED") await bookSale(tx, orderId, userId);

    let refund: { refundAmount?: number; refundMethod?: string; refundedAt?: Date; paymentStatus?: "REFUNDED" } = {};
    if (to === "CANCELLED" || to === "RETURNED") {
      const paid = o.paymentStatus === "PAID";
      if (paid && !REFUND_METHODS.includes(opts.refundMethod as (typeof REFUND_METHODS)[number]))
        throw new Error("This order was paid. Choose how the money was refunded.");
      const reason = (opts.reason?.trim() || (to === "RETURNED" ? "Parcel returned by courier" : "Order cancelled")).slice(0, 200);
      if (to === "CANCELLED" && (opts.reason?.trim().length ?? 0) < 3) throw new Error("Choose why the order is cancelled");
      // Booked orders get a credit note (stock back, revenue reversed on today's date). The invoice is kept.
      if (o.saleId) await returnWholeSale(tx, o.saleId, { refundMethod: (paid ? opts.refundMethod : "COD") as "CASH", reason }, userId);
      if (paid && !o.saleId) // paid but never booked: the money sits in Customer advances — pay it back
        await post(tx, { source: "REFUND", refId: o.id, memo: `${o.orderNo} refund`, userId,
          lines: [{ account: "ADVANCE", debit: toNum(o.total) }, { account: await methodAccount(tx, opts.refundMethod as "CASH"), credit: toNum(o.total) }] });
      if (paid) refund = { refundAmount: toNum(o.total), refundMethod: opts.refundMethod, refundedAt: new Date(), paymentStatus: "REFUNDED" };
      if (to === "RETURNED" && opts.courierLoss && opts.courierLoss > 0)
        // the courier keeps its fee out of the COD money it owes us
        await createExpense(tx, { category: "Courier", amount: opts.courierLoss, note: `Returned parcel ${o.orderNo}`, paidFromId: await acct(tx, "COD_REC"), userId });
    }
    const paymentStatus = to === "DELIVERED" && o.paymentMethod === "COD" ? "PAID" : undefined;
    return tx.order.update({ where: { id: orderId }, data: { status: to, ...(to === "CANCELLED" ? { cancelReason: opts.reason!.trim().slice(0, 300) } : {}), ...(paymentStatus ? { paymentStatus } : {}), ...refund } });
  });
}

/** Called after SSLCommerz validation succeeds. */
export async function markOrderPaid(tranId: string, valId: string, amount: number) {
  const o = await db.order.findUnique({ where: { tranId } });
  if (!o) throw new Error("Order not found");
  if (Math.abs(toNum(o.total) - amount) > 0.01) throw new Error("Paid amount does not match order total");
  // Step 1: record the payment on its own, so money received is never lost (Dr SSLCommerz / Cr Customer advances).
  const firstPayment = await db.$transaction(async (tx) => {
    const r = await tx.order.updateMany({ where: { id: o.id, paymentStatus: { not: "PAID" } }, data: { paymentStatus: "PAID", valId } });
    if (r.count === 1) await post(tx, { source: "ORDER_PAYMENT", refId: o.id, memo: `${o.orderNo} paid online (${valId})`,
      lines: [{ account: "SSL_CLEAR", debit: toNum(o.total) }, { account: "ADVANCE", credit: toNum(o.total) }] });
    return r.count === 1;
  });
  if (firstPayment) void notifyOrder("NEW", o.id);
  // Step 2: auto-confirm. If stock ran out meanwhile, it stays PENDING + PAID for staff to handle.
  try {
    const confirmed = await db.$transaction(async (tx) => {
      const cur = await tx.order.findUniqueOrThrow({ where: { id: o.id } });
      if (cur.status !== "PENDING") return false;
      await bookSale(tx, o.id, null);
      await tx.order.update({ where: { id: o.id }, data: { status: "CONFIRMED" } });
      return true;
    });
    if (confirmed) void notifyOrder("CONFIRMED", o.id);
  } catch (e) {
    console.error(`Order ${o.orderNo} paid but could not auto-confirm:`, e);
  }
}

export async function markOrderPaymentFailed(tranId: string) {
  await db.order.updateMany({ where: { tranId, paymentStatus: "UNPAID" }, data: { paymentStatus: "FAILED" } });
}
