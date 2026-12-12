import type { Tx } from "@/lib/db";

/** Gapless, concurrency-safe document numbers, e.g. INV-000123. */
export async function nextNumber(tx: Tx, key: "INV" | "ORD" | "PO" | "RET" | "JV"): Promise<string> {
  const c = await tx.counter.upsert({
    where: { key },
    create: { key, value: 1 },
    update: { value: { increment: 1 } },
  });
  return `${key}-${String(c.value).padStart(6, "0")}`;
}
