import type { MovementType } from "@prisma/client";
import type { Tx } from "@/lib/db";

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
  return p.stock;
}
