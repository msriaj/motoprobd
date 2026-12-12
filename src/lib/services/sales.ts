import { z } from "zod";
import { db } from "@/lib/db";
import { toNum } from "@/lib/format";
import { changeStock } from "./stock";
import { nextNumber } from "./numbering";
import { postSale, methodAccount } from "./ledger";

export const posSaleSchema = z.object({
  items: z.array(z.object({ productId: z.string().min(1), qty: z.number().int().positive().max(999) })).min(1),
  discount: z.number().min(0).default(0),
  discountReason: z.string().trim().max(120).optional().default(""),
  paymentMethod: z.enum(["CASH", "CARD", "BKASH", "NAGAD", "BANK"]),
  customerName: z.string().trim().max(100).optional(),
  customerPhone: z.string().trim().regex(/^01\d{9}$/, "Phone must be 11 digits starting with 01").optional().or(z.literal("")),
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

    const lines = data.items.map((i) => {
      const p = byId.get(i.productId)!;
      return { productId: p.id, name: p.name, qty: i.qty, price: toNum(p.salePrice), cost: toNum(p.costPrice) };
    });
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const discount = Math.min(data.discount, subtotal);
    if (discount > 0 && data.discountReason.length < 3) throw new Error("Write a reason for the discount");
    if (role === "CASHIER" && discount > subtotal * CASHIER_MAX_DISCOUNT_PCT / 100 + 0.001)
      throw new Error(`Cashiers can give at most ${CASHIER_MAX_DISCOUNT_PCT}% discount (৳${Math.floor(subtotal * CASHIER_MAX_DISCOUNT_PCT / 100)}). Ask a manager for more.`);

    let customerId: string | undefined;
    let customerName = data.customerName || "Walk-in";
    if (data.customerPhone) {
      const c = await tx.customer.upsert({
        where: { phone: data.customerPhone },
        update: data.customerName ? { name: data.customerName } : {},
        create: { phone: data.customerPhone, name: data.customerName || "Customer" },
      });
      customerId = c.id;
      customerName = c.name;
    }

    const invoiceNo = await nextNumber(tx, "INV");
    const sale = await tx.sale.create({
      data: {
        invoiceNo, channel: "POS", customerId, customerName, subtotal, discount, reason: discount > 0 ? data.discountReason : "",
        total: subtotal - discount, paymentMethod: data.paymentMethod, cashierId,
        items: { create: lines },
      },
      include: { items: true },
    });
    await postSale(tx, sale, await methodAccount(tx, data.paymentMethod), cashierId);
    for (const l of lines) {
      await changeStock(tx, { productId: l.productId, change: -l.qty, type: "SALE", refId: sale.id, note: invoiceNo, userId: cashierId });
    }
    return sale;
  });
}
