import { z } from "zod";
import { db } from "@/lib/db";
import { toNum } from "@/lib/format";
import { changeStock } from "./stock";
import { nextNumber } from "./numbering";
import { post } from "./ledger";

export const purchaseSchema = z.object({
  supplierId: z.string().min(1, "Choose a supplier"),
  note: z.string().max(300).default(""),
  items: z.array(z.object({ productId: z.string().min(1), qty: z.number().int().positive(), unitCost: z.number().positive() })).min(1, "Add at least one item"),
});

export async function createPurchase(input: z.input<typeof purchaseSchema>) {
  const data = purchaseSchema.parse(input);
  return db.$transaction(async (tx) => {
    const purchaseNo = await nextNumber(tx, "PO");
    const total = data.items.reduce((s, i) => s + i.qty * i.unitCost, 0);
    return tx.purchase.create({
      data: { purchaseNo, supplierId: data.supplierId, note: data.note, total, items: { create: data.items } },
    });
  });
}

/** Receive goods: adds stock, updates average cost, adds to supplier due. Runs once only. */
export async function receivePurchase(purchaseId: string, userId: string) {
  return db.$transaction(async (tx) => {
    const flip = await tx.purchase.updateMany({ where: { id: purchaseId, status: "ORDERED" }, data: { status: "RECEIVED", receivedAt: new Date() } });
    if (flip.count !== 1) throw new Error("Purchase is not in ORDERED status");
    const po = await tx.purchase.findUniqueOrThrow({ where: { id: purchaseId }, include: { items: { include: { product: true } } } });
    for (const i of po.items) {
      const p = await tx.product.findUniqueOrThrow({ where: { id: i.productId } });
      const oldQty = Math.max(p.stock, 0);
      const avg = (oldQty * toNum(p.costPrice) + i.qty * toNum(i.unitCost)) / (oldQty + i.qty);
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
