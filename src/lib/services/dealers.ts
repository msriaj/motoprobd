import { z } from "zod";
import { db, type Tx } from "@/lib/db";
import { toNum } from "@/lib/format";
import { post } from "./ledger";

const r2 = (n: number) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------- tiers

export const tierSchema = z.object({
  name: z.string().trim().min(2, "Tier name is required").max(40),
  discountPct: z.coerce.number().min(0, "Use 0–100").max(100, "Use 0–100"),
});

export async function saveTier(id: string | null, input: unknown) {
  const d = tierSchema.parse(input);
  return id ? db.dealerTier.update({ where: { id }, data: d }) : db.dealerTier.create({ data: d });
}

export async function deleteTier(id: string) {
  const used = await db.customer.count({ where: { tierId: id } });
  if (used) throw new Error(`${used} dealer${used > 1 ? "s are" : " is"} in this tier. Move them to another tier first.`);
  await db.dealerTier.delete({ where: { id } });
}

// ---------------------------------------------------------------- dealers

export const dealerSchema = z.object({
  name: z.string().trim().min(2, "Contact name is required").max(100),
  shopName: z.string().trim().max(120).default(""),
  phone: z.string().trim().regex(/^01\d{9}$/, "Phone must be 11 digits starting with 01"),
  address: z.string().trim().max(300).default(""),
  tierId: z.string().trim().min(1, "Choose a price tier"),
  creditLimit: z.coerce.number().min(0).max(100_000_000).default(0),
  openingDue: z.coerce.number().min(0).max(100_000_000).default(0),
  note: z.string().trim().max(500).default(""),
});
export type DealerInput = z.input<typeof dealerSchema>;

/**
 * Creates a dealer (or turns an existing retail customer with the same phone into one) or updates a dealer.
 * Changing the opening due posts only the difference: Dr Dealer dues / Cr Opening balance equity.
 */
export async function saveDealer(id: string | null, input: DealerInput, userId?: string | null) {
  const d = dealerSchema.parse(input);
  return db.$transaction(async (tx) => {
    const tier = await tx.dealerTier.findUnique({ where: { id: d.tierId } });
    if (!tier) throw new Error("Choose a price tier");
    const samePhone = await tx.customer.findUnique({ where: { phone: d.phone } });
    if (id && samePhone && samePhone.id !== id) throw new Error("Another customer already has this phone number");
    const existing = id ? await tx.customer.findUniqueOrThrow({ where: { id } }) : samePhone;
    if (!id && existing?.isDealer) throw new Error(`${existing.shopName || existing.name} is already a dealer with this phone`);

    const data = { name: d.name, shopName: d.shopName, phone: d.phone, address: d.address, tierId: d.tierId, creditLimit: d.creditLimit, note: d.note, isDealer: true };
    const before = existing ? toNum(existing.openingDue) : 0;
    const delta = r2(d.openingDue - before);
    const c = existing
      ? await tx.customer.update({ where: { id: existing.id }, data: { ...data, openingDue: d.openingDue, balanceDue: { increment: delta } } })
      : await tx.customer.create({ data: { ...data, openingDue: d.openingDue, balanceDue: d.openingDue } });
    if (delta !== 0) await postOpening(tx, c.id, c.shopName || c.name, delta, userId);
    return c;
  });
}

async function postOpening(tx: Tx, customerId: string, name: string, delta: number, userId?: string | null) {
  const amt = Math.abs(delta);
  await post(tx, {
    source: "CUSTOMER_OPENING", refId: customerId, memo: `Opening due · ${name}`, userId,
    lines: delta > 0 ? [{ account: "AR", debit: amt }, { account: "OPENING", credit: amt }] : [{ account: "OPENING", debit: amt }, { account: "AR", credit: amt }],
  });
}

/** Stops treating a customer as a dealer. Only allowed once nothing is owed. */
export async function removeDealer(id: string) {
  const c = await db.customer.findUniqueOrThrow({ where: { id } });
  if (Math.abs(toNum(c.balanceDue)) > 0.005) throw new Error("This dealer still has a balance. Settle it first.");
  await db.customer.update({ where: { id }, data: { isDealer: false, creditLimit: 0 } });
}

// ---------------------------------------------------------------- payments

const paymentSchema = z.object({
  customerId: z.string().min(1),
  amount: z.coerce.number().positive("Enter the amount received").max(100_000_000),
  accountId: z.string().min(1, "Choose where the money went"),
  note: z.string().trim().max(200).default(""),
});

/** Dealer pays towards their due: Dr money account / Cr Dealer dues. Paying more than owed leaves an advance (negative due). */
export async function receiveDealerPayment(input: z.input<typeof paymentSchema>, userId?: string | null) {
  const d = paymentSchema.parse(input);
  return db.$transaction(async (tx) => {
    const to = await tx.account.findUniqueOrThrow({ where: { id: d.accountId } });
    if (!to.isMoney || to.system === "COD_REC" || to.system === "SSL_CLEAR") throw new Error("Choose a cash, bank or wallet account");
    const c = await tx.customer.findUniqueOrThrow({ where: { id: d.customerId } });
    if (!c.isDealer) throw new Error("Only dealers have an account");
    const pay = await tx.customerPayment.create({ data: { customerId: c.id, amount: d.amount, note: d.note, accountId: to.id, method: to.method ?? "BANK", userId: userId ?? null } });
    await tx.customer.update({ where: { id: c.id }, data: { balanceDue: { decrement: d.amount } } });
    await post(tx, { source: "CUSTOMER_PAYMENT", refId: pay.id, memo: `Received from ${c.shopName || c.name}${d.note ? ` · ${d.note}` : ""}`, userId,
      lines: [{ account: to.id, debit: d.amount }, { account: "AR", credit: d.amount }] });
    return pay;
  });
}

// ---------------------------------------------------------------- statement

export type StatementRow = { date: Date; kind: "OPENING" | "INVOICE" | "RETURN" | "PAYMENT"; ref: string; href?: string; detail: string; debit: number; credit: number; balance: number };

/**
 * Everything that changed what the dealer owes, oldest first, with a running balance.
 * Invoice: debit the total, credit what was paid at the counter. Return to account: credit. Payment: credit.
 * Returns refunded in cash don't change the due, so they're left out.
 */
export async function dealerStatement(customerId: string, from?: Date, to?: Date) {
  const c = await db.customer.findUniqueOrThrow({ where: { id: customerId }, include: { tier: true } });
  const [sales, payments] = await Promise.all([
    db.sale.findMany({ where: { customerId }, orderBy: { createdAt: "asc" }, select: { id: true, invoiceNo: true, kind: true, total: true, dueAmount: true, paymentMethod: true, createdAt: true, reason: true, tierName: true } }),
    db.customerPayment.findMany({ where: { customerId }, orderBy: { createdAt: "asc" }, include: { account: true } }),
  ]);
  const rows: Omit<StatementRow, "balance">[] = [];
  if (toNum(c.openingDue) !== 0) rows.push({ date: c.createdAt, kind: "OPENING", ref: "Opening", detail: "Due carried over", debit: toNum(c.openingDue), credit: 0 });
  for (const s of sales) {
    const total = toNum(s.total);
    if (s.kind === "SALE") {
      const paid = r2(total - toNum(s.dueAmount));
      rows.push({ date: s.createdAt, kind: "INVOICE", ref: s.invoiceNo, href: `/admin/sales/${s.id}`, detail: paid > 0 ? `Paid ৳${paid.toLocaleString("en-IN")} at counter (${s.paymentMethod})` : "On account", debit: total, credit: paid });
    } else if (s.paymentMethod === "CREDIT") {
      rows.push({ date: s.createdAt, kind: "RETURN", ref: s.invoiceNo, href: `/admin/sales/${s.id}`, detail: `Return to account${s.reason ? ` · ${s.reason}` : ""}`, debit: 0, credit: Math.abs(total) });
    }
  }
  for (const p of payments) rows.push({ date: p.createdAt, kind: "PAYMENT", ref: "Payment", detail: `${p.account?.name ?? p.method}${p.note ? ` · ${p.note}` : ""}`, debit: 0, credit: toNum(p.amount) });
  rows.sort((a, b) => a.date.getTime() - b.date.getTime());

  let bal = 0, opening = 0;
  const out: StatementRow[] = [];
  for (const r of rows) {
    bal = r2(bal + r.debit - r.credit);
    if (from && r.date < from) { opening = bal; continue; }
    if (to && r.date >= to) continue;
    out.push({ ...r, balance: bal });
  }
  return { customer: c, opening: from ? opening : 0, rows: out, closing: out.length ? out[out.length - 1].balance : (from ? opening : 0) };
}
