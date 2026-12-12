import { z } from "zod";
import { db } from "@/lib/db";
import { post, acct } from "./ledger";

/** Move money between two money accounts, e.g. courier COD settlement → bank, cash deposit → bank, bank → bKash. */
export const transferSchema = z.object({
  fromId: z.string().min(1), toId: z.string().min(1),
  amount: z.coerce.number().positive("Amount must be more than 0"),
  fee: z.coerce.number().min(0).default(0),
  note: z.string().max(200).default(""),
  date: z.date().optional(),
}).refine((d) => d.fromId !== d.toId, "Choose two different accounts").refine((d) => d.fee < d.amount, "Fee must be less than the amount");

/** `amount` leaves the from-account; `amount − fee` arrives; the fee is booked as Bank & payment fees. */
export async function transfer(input: z.input<typeof transferSchema>, userId: string) {
  const d = transferSchema.parse(input);
  return db.$transaction(async (tx) => {
    const [from, to] = await Promise.all([tx.account.findUniqueOrThrow({ where: { id: d.fromId } }), tx.account.findUniqueOrThrow({ where: { id: d.toId } })]);
    if (!from.isMoney || !to.isMoney) throw new Error("Transfers are only between cash, bank and wallet accounts");
    return post(tx, {
      source: "TRANSFER", memo: `${from.name} → ${to.name}${d.note ? ` · ${d.note}` : ""}`, date: d.date, userId,
      lines: [{ account: to.id, debit: d.amount - d.fee }, { account: "FEES", debit: d.fee }, { account: from.id, credit: d.amount }],
    });
  });
}

/** Owner puts money into the business (capital) or takes it out for personal use (drawings). */
export const ownerSchema = z.object({
  kind: z.enum(["CAPITAL", "DRAWINGS"]), accountId: z.string().min(1),
  amount: z.coerce.number().positive("Amount must be more than 0"), note: z.string().max(200).default(""), date: z.date().optional(),
});
export async function ownerMoney(input: z.input<typeof ownerSchema>, userId: string) {
  const d = ownerSchema.parse(input);
  return db.$transaction(async (tx) => {
    const a = await tx.account.findUniqueOrThrow({ where: { id: d.accountId } });
    if (!a.isMoney) throw new Error("Choose a cash, bank or wallet account");
    const eq = await acct(tx, d.kind);
    return post(tx, {
      source: d.kind === "CAPITAL" ? "CAPITAL" : "DRAWINGS", memo: `${d.kind === "CAPITAL" ? "Owner capital in" : "Owner drawings"} · ${a.name}${d.note ? ` · ${d.note}` : ""}`, date: d.date, userId,
      lines: d.kind === "CAPITAL" ? [{ account: a.id, debit: d.amount }, { account: eq, credit: d.amount }] : [{ account: eq, debit: d.amount }, { account: a.id, credit: d.amount }],
    });
  });
}

/** Opening balance of a money account when you start using MotoPro (cash in drawer, bank balance…). */
export async function openingBalance(accountId: string, amount: number, userId: string) {
  if (!(amount > 0)) throw new Error("Amount must be more than 0");
  return db.$transaction(async (tx) => {
    const a = await tx.account.findUniqueOrThrow({ where: { id: accountId } });
    if (!a.isMoney) throw new Error("Choose a cash, bank or wallet account");
    return post(tx, { source: "OPENING", memo: `Opening balance · ${a.name}`, userId, lines: [{ account: a.id, debit: amount }, { account: "OPENING", credit: amount }] });
  });
}

/** Adds another bank/wallet account (e.g. a second bank). */
export async function addMoneyAccount(name: string) {
  const n = name.trim();
  if (n.length < 2) throw new Error("Name is required");
  const last = await db.account.findFirst({ where: { code: { gte: "1070", lt: "1100" } }, orderBy: { code: "desc" } });
  const code = String(last ? Number(last.code) + 1 : 1070);
  if (Number(code) >= 1100) throw new Error("Too many money accounts");
  return db.account.create({ data: { code, name: n, type: "ASSET", isMoney: true } });
}
