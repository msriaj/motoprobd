import type { MovementType } from "@prisma/client";
import type { Tx } from "@/lib/db";
import { toNum } from "@/lib/format";
import { post } from "./ledger";

export class StockError extends Error {}

/**
 * The only way stock changes. Updates Product.stock atomically and writes a StockMovement row.
 * Decreases fail (StockError) if they would make stock negative.
 */
export async function changeStock(
  tx: Tx,
  args: { productId: string; change: number; type: MovementType; refId?: string; note?: string; userId?: string | null },
): Promise<number> {
  const { productId, change } = args;
  if (!Number.isInteger(change) || change === 0) throw new StockError("Quantity must be a non-zero whole number");

  const res = await tx.product.updateMany({
    where: change < 0 ? { id: productId, stock: { gte: -change } } : { id: productId },
    data: { stock: { increment: change } },
  });
  if (res.count !== 1) {
    const p = await tx.product.findUnique({ where: { id: productId }, select: { name: true, stock: true } });
    throw new StockError(p ? `Not enough stock for "${p.name}" (available ${p.stock})` : "Product not found");
  }
  const p = await tx.product.findUniqueOrThrow({ where: { id: productId }, select: { stock: true } });
  await tx.stockMovement.create({
    data: {
      productId, change, balance: p.stock, type: args.type,
      refId: args.refId, note: args.note ?? "", userId: args.userId ?? null,
    },
  });
  // Stock that appears/disappears outside a sale or purchase changes the books too (valued at average cost).
  if (args.type === "OPENING" || args.type === "ADJUSTMENT") {
    const prod = await tx.product.findUniqueOrThrow({ where: { id: productId }, select: { name: true, costPrice: true } });
    const value = Math.abs(change) * toNum(prod.costPrice);
    const other = args.type === "OPENING" ? "OPENING" : change < 0 ? "SHRINK" : "OTHER_INCOME";
    await post(tx, {
      source: args.type === "OPENING" ? "OPENING_STOCK" : "STOCK_ADJUSTMENT", refId: productId, userId: args.userId,
      memo: `${change > 0 ? "+" : ""}${change} × ${prod.name}${args.note ? ` · ${args.note}` : ""}`,
      lines: change > 0 ? [{ account: "INVENTORY", debit: value }, { account: other, credit: value }] : [{ account: other, debit: value }, { account: "INVENTORY", credit: value }],
    });
  }
  return p.stock;
}
