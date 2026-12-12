import { z } from "zod";
import { db } from "@/lib/db";
import { toNum } from "@/lib/format";
import { changeStock } from "./stock";
import { nextNumber } from "./numbering";
import { post } from "./ledger";

export const purchaseSchema = z.object({
  supplierId: z.string().min(1, "Choose a supplier"),
  supplierRef: z.string().trim().max(60).default(""),
  invoiceDate: z.date().optional(),
  note: z.string().max(300).default(""),
  discount: z.number().min(0).default(0),
  extraCost: z.number().min(0).default(0),
  items: z.array(z.object({ productId: z.string().min(1), qty: z.number().int().positive("Quantity must be at least 1"), unitCost: z.number().positive("Every item needs a cost above 0") }))
    .min(1, "Add at least one item").max(300)
    .refine((a) => new Set(a.map((i) => i.productId)).size === a.length, "The same product is listed twice"),
}).refine((d) => d.discount < d.items.reduce((s, i) => s + i.qty * i.unitCost, 0), "Discount must be less than the items total");

const r2 = (n: number) => Math.round(n * 100) / 100;

export async function createPurchase(input: z.input<typeof purchaseSchema>) {
  const data = purchaseSchema.parse(input);
  return db.$transaction(async (tx) => {
    const purchaseNo = await nextNumber(tx, "PO");
    const items = data.items.reduce((s, i) => s + i.qty * i.unitCost, 0);
    const total = r2(items - data.discount + data.extraCost);
    return tx.purchase.create({
      data: {
        purchaseNo, supplierId: data.supplierId, supplierRef: data.supplierRef, invoiceDate: data.invoiceDate ?? null, note: data.note,
        discount: data.discount, extraCost: data.extraCost, total, items: { create: data.items },
      },
    });
  });
}

/** Real cost per piece: each line's share (by value) of the discount and extra costs, so stock is valued at what it truly cost. */
export function landedCosts(items: { qty: number; unitCost: number }[], discount: number, extraCost: number) {
  const value = items.reduce((s, i) => s + i.qty * i.unitCost, 0);
  const adj = extraCost - discount;
  return items.map((i) => (value > 0 ? r2(i.unitCost + (adj * (i.unitCost / value))) : i.unitCost));
}

/** Receive goods: adds stock, updates average cost, adds to supplier due. Runs once only. */
export async function receivePurchase(purchaseId: string, userId: string) {
  return db.$transaction(async (tx) => {
    const flip = await tx.purchase.updateMany({ where: { id: purchaseId, status: "ORDERED" }, data: { status: "RECEIVED", receivedAt: new Date() } });
    if (flip.count !== 1) throw new Error("Purchase is not in ORDERED status");
    const po = await tx.purchase.findUniqueOrThrow({ where: { id: purchaseId }, include: { items: { include: { product: true } } } });
    const landed = landedCosts(po.items.map((i) => ({ qty: i.qty, unitCost: toNum(i.unitCost) })), toNum(po.discount), toNum(po.extraCost));
    for (const [k, i] of po.items.entries()) {
      const p = await tx.product.findUniqueOrThrow({ where: { id: i.productId } });
      await tx.purchaseItem.update({ where: { id: i.id }, data: { landedCost: landed[k] } });
      const oldQty = Math.max(p.stock, 0);
      const avg = (oldQty * toNum(p.costPrice) + i.qty * landed[k]) / (oldQty + i.qty);
      await tx.product.update({ where: { id: p.id }, data: { costPrice: Math.round(avg * 100) / 100 } });
      await changeStock(tx, { productId: i.productId, change: i.qty, type: "PURCHASE", refId: po.id, note: po.purchaseNo, userId });
    }
    await tx.supplier.update({ where: { id: po.supplierId }, data: { balanceDue: { increment: po.total } } });
    const sup = await tx.supplier.findUniqueOrThrow({ where: { id: po.supplierId }, select: { name: true } });
    await post(tx, { source: "PURCHASE", refId: po.id, memo: `${po.purchaseNo} · ${sup.name}`, userId,
      lines: [{ account: "INVENTORY", debit: toNum(po.total) }, { account: "AP", credit: toNum(po.total) }] });
    return po;
  });
}

export async function cancelPurchase(purchaseId: string) {
  const r = await db.purchase.updateMany({ where: { id: purchaseId, status: "ORDERED" }, data: { status: "CANCELLED" } });
  if (r.count !== 1) throw new Error("Only ORDERED purchases can be cancelled");
}

export const supplierPaymentSchema = z.object({
  supplierId: z.string().min(1),
  amount: z.number().positive("Amount must be more than 0"),
  accountId: z.string().min(1, "Choose where the money was paid from"),
  note: z.string().max(300).default(""),
});

/** Pays a supplier from a cash/bank/wallet account: Dr Supplier payables / Cr that account. */
export async function paySupplier(input: z.input<typeof supplierPaymentSchema>, userId?: string | null) {
  const d = supplierPaymentSchema.parse(input);
  return db.$transaction(async (tx) => {
    const from = await tx.account.findUniqueOrThrow({ where: { id: d.accountId } });
    if (!from.isMoney) throw new Error("Choose a cash, bank or wallet account");
    const sup = await tx.supplier.findUniqueOrThrow({ where: { id: d.supplierId } });
    const pay = await tx.supplierPayment.create({ data: { supplierId: d.supplierId, amount: d.amount, note: d.note, accountId: from.id, method: from.method ?? "BANK" } });
    await tx.supplier.update({ where: { id: d.supplierId }, data: { balanceDue: { decrement: d.amount } } });
    await post(tx, { source: "SUPPLIER_PAYMENT", refId: pay.id, memo: `Paid ${sup.name}${d.note ? ` · ${d.note}` : ""}`, userId,
      lines: [{ account: "AP", debit: d.amount }, { account: from.id, credit: d.amount }] });
    return pay;
  });
}
