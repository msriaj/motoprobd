import { z } from "zod";
import type { PaymentMethod } from "@prisma/client";
import type { Tx } from "@/lib/db";
import { db } from "@/lib/db";
import { toNum } from "@/lib/format";
import { changeStock } from "./stock";
import { nextNumber } from "./numbering";
import { postReturn, methodAccount, acct } from "./ledger";

/** Days a customer can bring parts back (printed on every receipt). After this only managers can accept a return. */
export const RETURN_DAYS = 7;
export const REFUND_METHODS = ["CASH", "BKASH", "NAGAD", "CARD", "BANK"] as const;

/** How many of each line can still be returned (sold minus already returned). Key: productId|name. */
export async function returnable(tx: Tx | typeof db, saleId: string) {
  const sale = await tx.sale.findUniqueOrThrow({ where: { id: saleId }, include: { items: true, returns: { include: { items: true } } } });
  const back = new Map<string, number>();
  for (const r of sale.returns) for (const i of r.items) back.set(`${i.productId}|${i.name}`, (back.get(`${i.productId}|${i.name}`) ?? 0) + Math.abs(i.qty));
  return {
    sale,
    lines: sale.items.map((i) => ({ ...i, key: `${i.productId}|${i.name}`, left: i.qty - (back.get(`${i.productId}|${i.name}`) ?? 0) })),
  };
}

const returnSchema = z.object({
  lines: z.array(z.object({ key: z.string(), qty: z.number().int().min(0).max(999) })),
  refundMethod: z.enum([...REFUND_METHODS, "COD", "SSLCOMMERZ", "CREDIT"]),
  reason: z.string().trim().min(3, "Write why the items came back").max(200),
  includeDelivery: z.boolean().default(false),
});
export type ReturnInput = z.infer<typeof returnSchema>;

/**
 * Creates a credit note (Sale kind RETURN, negative amounts) against an invoice and puts the stock back.
 * The original invoice is never changed or deleted, so past reports stay correct.
 * Refund = returned items at the price paid, minus their share of any invoice discount (+ delivery if included).
 */
export async function createReturn(tx: Tx, saleId: string, input: ReturnInput, userId: string | null) {
  const data = returnSchema.parse(input);
  const { sale, lines } = await returnable(tx, saleId);
  if (sale.kind !== "SALE") throw new Error("This is already a credit note");
  const dealer = data.refundMethod === "CREDIT" && sale.customerId ? await tx.customer.findUnique({ where: { id: sale.customerId } }) : null;
  if (data.refundMethod === "CREDIT" && !dealer?.isDealer) throw new Error("Only a dealer's invoice can be returned to their account");
  const byKey = new Map(lines.map((l) => [l.key, l]));
  const picked = data.lines.filter((l) => l.qty > 0).map((l) => {
    const line = byKey.get(l.key);
    if (!line) throw new Error("Item is not on this invoice");
    if (l.qty > line.left) throw new Error(`Only ${line.left} of "${line.name}" can still be returned`);
    return { line, qty: l.qty };
  });
  if (!picked.length) throw new Error("Choose at least one item to return");

  const itemsValue = picked.reduce((s, p) => s + toNum(p.line.price) * p.qty, 0);
  const subtotal = toNum(sale.subtotal);
  const discountShare = subtotal > 0 ? Math.round((toNum(sale.discount) * itemsValue / subtotal) * 100) / 100 : 0;
  const delivery = data.includeDelivery ? toNum(sale.deliveryCharge) : 0;
  const refund = itemsValue - discountShare + delivery;

  const invoiceNo = await nextNumber(tx, "RET");
  const credit = await tx.sale.create({
    data: {
      invoiceNo, kind: "RETURN", returnOfId: sale.id, reason: data.reason, channel: sale.channel,
      customerId: sale.customerId, customerName: sale.customerName,
      subtotal: -itemsValue, discount: -discountShare, deliveryCharge: -delivery, total: -refund,
      paymentMethod: data.refundMethod as PaymentMethod, cashierId: userId,
      items: { create: picked.map((p) => ({ productId: p.line.productId, name: p.line.name, qty: -p.qty, price: p.line.price, cost: p.line.cost })) },
    },
    include: { items: true },
  });
  // Dealer: "CREDIT" lowers what they owe (credits Dealer dues via the CREDIT method account).
  if (dealer) await tx.customer.update({ where: { id: dealer.id }, data: { balanceDue: { decrement: refund } } });
  // Unpaid COD cancelled → just reduces what the courier/customer owes; otherwise money goes out of the refund account.
  await postReturn(tx, credit, data.refundMethod === "COD" ? await acct(tx, "COD_REC") : await methodAccount(tx, data.refundMethod as PaymentMethod), userId);
  for (const p of picked) {
    await changeStock(tx, { productId: p.line.productId, change: p.qty, type: "RETURN", refId: credit.id, note: `${invoiceNo} (return of ${sale.invoiceNo})`, userId });
  }
  return credit;
}

/** Full reversal of an invoice (used when an online order is cancelled or comes back). */
export async function returnWholeSale(tx: Tx, saleId: string, opts: { refundMethod: ReturnInput["refundMethod"]; reason: string }, userId: string | null) {
  const { lines } = await returnable(tx, saleId);
  return createReturn(tx, saleId, {
    lines: lines.filter((l) => l.left > 0).map((l) => ({ key: l.key, qty: l.left })),
    refundMethod: opts.refundMethod, reason: opts.reason, includeDelivery: true,
  }, userId);
}
