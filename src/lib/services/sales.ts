import { z } from "zod";
import { db } from "@/lib/db";
import { toNum } from "@/lib/format";
import { changeStock } from "./stock";
import { nextNumber } from "./numbering";
import { postSale, methodAccount } from "./ledger";
import { dealerPrice } from "@/lib/wholesale";

export const posSaleSchema = z.object({
  items: z.array(z.object({ productId: z.string().min(1), qty: z.number().int().positive().max(999) })).min(1),
  discount: z.number().min(0).default(0),
  discountReason: z.string().trim().max(120).optional().default(""),
  paymentMethod: z.enum(["CASH", "CARD", "BKASH", "NAGAD", "BANK"]),
  customerName: z.string().trim().max(100).optional(),
  customerPhone: z.string().trim().regex(/^01\d{9}$/, "Phone must be 11 digits starting with 01").optional().or(z.literal("")),
  /** Saved on the customer (needs a phone). Blank keeps the address we already have. */
  customerAddress: z.string().trim().max(300).optional().default(""),
  /** Wholesale: the dealer buying. Prices come from the dealer's tier. */
  dealerId: z.string().optional(),
  /** Wholesale: amount paid at the counter now; the rest goes on the dealer's account. Blank = pays in full. */
  paidNow: z.number().min(0).optional(),
  /** Wholesale: a manager agreed to go over the dealer's credit limit. */
  allowOverLimit: z.boolean().optional().default(false),
});
export type PosSaleInput = z.input<typeof posSaleSchema>;

/** Most a cashier may knock off an invoice; managers/admins have no cap. */
export const CASHIER_MAX_DISCOUNT_PCT = 10;

/** Counter sale. Prices and costs always come from the database. */
export async function createPosSale(input: PosSaleInput, cashierId: string, role: "ADMIN" | "MANAGER" | "CASHIER" = "CASHIER") {
  const data = posSaleSchema.parse(input);
  return db.$transaction(async (tx) => {
    const ids = [...new Set(data.items.map((i) => i.productId))];
    const products = await tx.product.findMany({ where: { id: { in: ids }, isActive: true } });
    if (products.length !== ids.length) throw new Error("Some products are unavailable");
    const byId = new Map(products.map((p) => [p.id, p]));

    const dealer = data.dealerId ? await tx.customer.findUnique({ where: { id: data.dealerId }, include: { tier: true } }) : null;
    if (data.dealerId && (!dealer || !dealer.isDealer)) throw new Error("Dealer not found");
    if (dealer && !dealer.tier) throw new Error("This dealer has no price tier. Set one on the dealer's page.");
    const pct = dealer?.tier ? toNum(dealer.tier.discountPct) : 0;

    const lines = data.items.map((i) => {
      const p = byId.get(i.productId)!;
      const retail = toNum(p.salePrice), cost = toNum(p.costPrice);
      if (!dealer) return { productId: p.id, name: p.name, qty: i.qty, price: retail, cost };
      return { productId: p.id, name: p.name, qty: i.qty, price: dealerPrice(retail, cost, pct), cost, listPrice: retail };
    });
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const discount = Math.min(data.discount, subtotal);
    if (discount > 0 && data.discountReason.length < 3) throw new Error("Write a reason for the discount");
    if (role === "CASHIER" && discount > subtotal * CASHIER_MAX_DISCOUNT_PCT / 100 + 0.001)
      throw new Error(`Cashiers can give at most ${CASHIER_MAX_DISCOUNT_PCT}% discount (৳${Math.floor(subtotal * CASHIER_MAX_DISCOUNT_PCT / 100)}). Ask a manager for more.`);

    const total = Math.round((subtotal - discount) * 100) / 100;
    let customerId: string | undefined;
    let customerName = data.customerName || "Walk-in";
    let due = 0;
    if (dealer) {
      customerId = dealer.id;
      customerName = dealer.shopName ? `${dealer.shopName} (${dealer.name})` : dealer.name;
      const paid = data.paidNow === undefined ? total : Math.min(data.paidNow, total);
      due = Math.round((total - paid) * 100) / 100;
      if (due > 0) {
        const limit = toNum(dealer.creditLimit), owed = toNum(dealer.balanceDue);
        if (limit <= 0 && role === "CASHIER") throw new Error("This dealer has no credit. They must pay in full, or ask a manager.");
        if (owed + due > limit + 0.001) {
          if (role === "CASHIER") throw new Error(`Over the credit limit: owes ৳${owed}, limit ৳${limit}. Ask a manager.`);
          if (!data.allowOverLimit) throw new Error(`This goes over ${dealer.shopName || dealer.name}'s credit limit (owes ৳${owed} of ৳${limit}). Tick "Allow over limit" to go ahead.`);
        }
      }
    } else if (data.customerPhone) {
      const c = await tx.customer.upsert({
        where: { phone: data.customerPhone },
        update: { ...(data.customerName ? { name: data.customerName } : {}), ...(data.customerAddress ? { address: data.customerAddress } : {}) },
        create: { phone: data.customerPhone, name: data.customerName || "Customer", address: data.customerAddress },
      });
      customerId = c.id;
      customerName = c.name;
    }

    const invoiceNo = await nextNumber(tx, "INV");
    const sale = await tx.sale.create({
      data: {
        invoiceNo, channel: "POS", customerId, customerName, subtotal, discount, reason: discount > 0 ? data.discountReason : "",
        total, dueAmount: due, tierName: dealer?.tier?.name ?? "", tierPct: pct,
        paymentMethod: due >= total && total > 0 ? "CREDIT" : data.paymentMethod, cashierId,
        items: { create: lines },
      },
      include: { items: true },
    });
    await postSale(tx, sale, await methodAccount(tx, data.paymentMethod), cashierId);
    if (dealer && due > 0) await tx.customer.update({ where: { id: dealer.id }, data: { balanceDue: { increment: due } } });
    for (const l of lines) {
      await changeStock(tx, { productId: l.productId, change: -l.qty, type: "SALE", refId: sale.id, note: invoiceNo, userId: cashierId });
    }
    return sale;
  });
}
