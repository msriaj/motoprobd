import type { Tx } from "@/lib/db";
import { post, expenseAccount } from "./ledger";

export const EXPENSE_CATEGORIES = ["Rent", "Salary", "Utilities", "Transport", "Marketing", "Maintenance", "Courier", "Bank & payment fees", "Tea & Snacks", "Other"];

/** Records an expense and posts it: Dr expense account (by category) / Cr the money account it was paid from. */
export async function createExpense(tx: Tx, d: { category: string; amount: number; note?: string; date?: Date; paidFromId: string; userId?: string | null }) {
  if (!(d.amount > 0)) throw new Error("Amount must be more than 0");
  const accountId = await expenseAccount(tx, d.category);
  const e = await tx.expense.create({
    data: { category: d.category, amount: d.amount, note: d.note ?? "", date: d.date ?? new Date(), userId: d.userId ?? null, accountId, paidFromId: d.paidFromId },
  });
  await post(tx, {
    source: "EXPENSE", refId: e.id, memo: `${d.category}${d.note ? ` · ${d.note}` : ""}`, date: e.date, userId: d.userId,
    lines: [{ account: accountId, debit: d.amount }, { account: d.paidFromId, credit: d.amount }],
  });
  return e;
}

/** Deletes an expense and its journal entry (admin correction). */
export async function deleteExpense(tx: Tx, id: string) {
  await tx.journalEntry.deleteMany({ where: { source: "EXPENSE", refId: id } });
  await tx.expense.delete({ where: { id } });
}
