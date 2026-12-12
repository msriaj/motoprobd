import type { AccountType, PaymentMethod, Prisma } from "@prisma/client";
import { db, type Tx } from "@/lib/db";
import { toNum } from "@/lib/format";
import { nextNumber } from "./numbering";

/**
 * Double-entry bookkeeping for MotoPro.
 *
 * Every money/stock event posts one balanced JournalEntry (debits = credits) in the SAME database
 * transaction as the business change, so the books can't drift from sales, stock or supplier dues.
 *
 *  Event                         Debit                                   Credit
 *  POS sale                      Cash/bKash/… (total), Discounts given    Sales (items) ; + Cost of goods sold / Inventory (at cost)
 *  Online order confirmed        Receivable-COD or Customer advances     Sales, Delivery income ; + COGS / Inventory
 *  Online payment received       SSLCommerz clearing                     Customer advances
 *  Return / credit note          Sales returns, Delivery income          Refund account, Discounts given ; + Inventory / COGS
 *  Purchase received             Inventory                               Supplier payables
 *  Supplier paid                 Supplier payables                       Cash/Bank/…
 *  Expense                       Expense account (by category)           Cash/Bank/…
 *  Stock removed (damage/loss)   Stock loss & damage                     Inventory
 *  Stock added (opening/found)   Inventory                               Opening balance equity / Stock gain
 *  Transfer (e.g. COD to bank)   To-account (+ Bank & payment fees)      From-account
 *  Manual (owner capital etc.)   chosen                                   chosen
 */

type Def = { code: string; name: string; type: AccountType; system: string; isMoney?: boolean; method?: PaymentMethod };
export const CHART: Def[] = [
  { code: "1010", name: "Cash in hand", type: "ASSET", system: "CASH", isMoney: true, method: "CASH" },
  { code: "1020", name: "bKash", type: "ASSET", system: "BKASH", isMoney: true, method: "BKASH" },
  { code: "1030", name: "Nagad", type: "ASSET", system: "NAGAD", isMoney: true, method: "NAGAD" },
  { code: "1040", name: "Bank account", type: "ASSET", system: "BANK", isMoney: true, method: "BANK" },
  { code: "1050", name: "Card payments (awaiting bank)", type: "ASSET", system: "CARD", isMoney: true, method: "CARD" },
  { code: "1060", name: "SSLCommerz (awaiting bank)", type: "ASSET", system: "SSL_CLEAR", isMoney: true, method: "SSLCOMMERZ" },
  { code: "1100", name: "COD with courier / due from customers", type: "ASSET", system: "COD_REC", isMoney: true, method: "COD" },
  { code: "1110", name: "Dealer dues (credit sales)", type: "ASSET", system: "AR", method: "CREDIT" },
  { code: "1200", name: "Inventory (stock at cost)", type: "ASSET", system: "INVENTORY" },
  { code: "2010", name: "Supplier payables", type: "LIABILITY", system: "AP" },
  { code: "2020", name: "Customer advances (paid, not yet booked)", type: "LIABILITY", system: "ADVANCE" },
  { code: "3010", name: "Owner's capital", type: "EQUITY", system: "CAPITAL" },
  { code: "3020", name: "Owner's drawings", type: "EQUITY", system: "DRAWINGS" },
  { code: "3030", name: "Opening balance equity", type: "EQUITY", system: "OPENING" },
  { code: "4010", name: "Sales", type: "INCOME", system: "SALES" },
  { code: "4020", name: "Sales returns", type: "INCOME", system: "SALES_RETURNS" },
  { code: "4030", name: "Discounts given", type: "INCOME", system: "DISCOUNT" },
  { code: "4040", name: "Delivery charges", type: "INCOME", system: "DELIVERY" },
  { code: "4090", name: "Other income / stock gain", type: "INCOME", system: "OTHER_INCOME" },
  { code: "5010", name: "Cost of goods sold", type: "EXPENSE", system: "COGS" },
  { code: "5020", name: "Stock loss & damage", type: "EXPENSE", system: "SHRINK" },
  { code: "6010", name: "Rent", type: "EXPENSE", system: "EXP_RENT" },
  { code: "6020", name: "Salary", type: "EXPENSE", system: "EXP_SALARY" },
  { code: "6030", name: "Utilities", type: "EXPENSE", system: "EXP_UTILITIES" },
  { code: "6040", name: "Transport", type: "EXPENSE", system: "EXP_TRANSPORT" },
  { code: "6050", name: "Marketing", type: "EXPENSE", system: "EXP_MARKETING" },
  { code: "6060", name: "Maintenance", type: "EXPENSE", system: "EXP_MAINTENANCE" },
  { code: "6070", name: "Courier", type: "EXPENSE", system: "EXP_COURIER" },
  { code: "6080", name: "Bank & payment fees", type: "EXPENSE", system: "FEES" },
  { code: "6090", name: "Tea & Snacks", type: "EXPENSE", system: "EXP_TEA" },
  { code: "6990", name: "Other", type: "EXPENSE", system: "EXP_OTHER" },
];

type Client = Tx | typeof db;
const ids = new Map<string, string>(); // system key -> account id (cached per process)

/** Creates any missing standard accounts. Safe to call repeatedly. */
export async function ensureChart(c: Client = db) {
  for (const d of CHART) {
    const found = await c.account.findFirst({ where: { OR: [{ system: d.system }, { code: d.code }] } });
    if (!found) await c.account.create({ data: { code: d.code, name: d.name, type: d.type, system: d.system, isMoney: !!d.isMoney, method: d.method ?? null } });
  }
}

/** Account id for a system key (CASH, SALES, INVENTORY…). */
export async function acct(c: Client, key: string): Promise<string> {
  const hit = ids.get(key);
  if (hit) return hit;
  let a = await c.account.findUnique({ where: { system: key }, select: { id: true } });
  if (!a) { await ensureChart(c); a = await c.account.findUniqueOrThrow({ where: { system: key }, select: { id: true } }); }
  ids.set(key, a.id);
  return a.id;
}

/** The money account that receives payments of a given method (Cash → Cash in hand, BANK → Bank…). */
export async function methodAccount(c: Client, method: PaymentMethod): Promise<string> {
  const a = await c.account.findUnique({ where: { method }, select: { id: true } });
  if (a) return a.id;
  await ensureChart(c);
  return (await c.account.findUniqueOrThrow({ where: { method }, select: { id: true } })).id;
}

/** Expense account for a category name; creates it (66xx) if it's a new category. */
export async function expenseAccount(c: Client, category: string): Promise<string> {
  await ensureChart(c);
  const name = category.trim() || "Other";
  const a = await c.account.findFirst({ where: { type: "EXPENSE", name: { equals: name, mode: "insensitive" }, system: { notIn: ["COGS", "SHRINK"] } } });
  if (a) return a.id;
  const last = await c.account.findFirst({ where: { code: { startsWith: "66" } }, orderBy: { code: "desc" } });
  const code = String(last ? Number(last.code) + 1 : 6610);
  return (await c.account.create({ data: { code, name, type: "EXPENSE" } })).id;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
export type Line = { account: string; debit?: number; credit?: number }; // account = system key or account id

/** Posts one balanced journal entry. Throws if debits ≠ credits. Zero lines are dropped. */
export async function post(tx: Tx, e: { source: string; refId?: string | null; memo: string; date?: Date; userId?: string | null; lines: Line[] }) {
  const lines: { accountId: string; debit: number; credit: number }[] = [];
  for (const l of e.lines) {
    const d = r2(l.debit ?? 0), cr = r2(l.credit ?? 0);
    if (d < 0 || cr < 0) throw new Error("Ledger amounts must not be negative");
    if (!d && !cr) continue;
    const accountId = /^[A-Z_]+$/.test(l.account) ? await acct(tx, l.account) : l.account;
    lines.push({ accountId, debit: d, credit: cr });
  }
  const dr = r2(lines.reduce((s, l) => s + l.debit, 0)), cr = r2(lines.reduce((s, l) => s + l.credit, 0));
  if (Math.abs(dr - cr) > 0.005) throw new Error(`Unbalanced journal (${e.source}): debit ${dr} ≠ credit ${cr}`);
  if (!lines.length) return null;
  const no = await nextNumber(tx, "JV");
  return tx.journalEntry.create({
    data: { no, source: e.source, refId: e.refId ?? null, memo: e.memo.slice(0, 200), date: e.date ?? new Date(), userId: e.userId ?? null, lines: { create: lines } },
  });
}

// ---------------------------------------------------------------- posting rules

type SaleWithItems = Prisma.SaleGetPayload<{ include: { items: true } }>;
const cost = (s: SaleWithItems) => r2(s.items.reduce((a, i) => a + Math.abs(i.qty) * toNum(i.cost), 0));

/** Invoice: money (or receivable) in, revenue out, stock leaves at cost. `s.dueAmount` of the total goes to the dealer's account (AR). */
export async function postSale(tx: Tx, s: SaleWithItems, debitAccount: string, userId?: string | null) {
  const sub = toNum(s.subtotal), disc = toNum(s.discount), del = toNum(s.deliveryCharge), total = toNum(s.total), c = cost(s);
  const due = r2(toNum(s.dueAmount ?? 0));
  return post(tx, {
    source: "SALE", refId: s.id, memo: `${s.invoiceNo} · ${s.customerName}`, date: s.createdAt, userId,
    lines: [
      { account: debitAccount, debit: r2(total - due) }, { account: "AR", debit: due }, { account: "DISCOUNT", debit: disc },
      { account: "SALES", credit: sub }, { account: "DELIVERY", credit: del },
      { account: "COGS", debit: c }, { account: "INVENTORY", credit: c },
    ],
  });
}

/** Credit note (amounts stored negative): revenue reversed, refund paid, stock back at cost. */
export async function postReturn(tx: Tx, s: SaleWithItems, refundAccount: string, userId?: string | null) {
  const sub = Math.abs(toNum(s.subtotal)), disc = Math.abs(toNum(s.discount)), del = Math.abs(toNum(s.deliveryCharge)), total = Math.abs(toNum(s.total)), c = cost(s);
  return post(tx, {
    source: "RETURN", refId: s.id, memo: `${s.invoiceNo} · ${s.customerName}${s.reason ? ` · ${s.reason}` : ""}`, date: s.createdAt, userId,
    lines: [
      { account: "SALES_RETURNS", debit: sub }, { account: "DELIVERY", debit: del },
      { account: "DISCOUNT", credit: disc }, { account: refundAccount, credit: total },
      { account: "INVENTORY", debit: c }, { account: "COGS", credit: c },
    ],
  });
}

// ---------------------------------------------------------------- reading the books

export type Bal = { id: string; code: string; name: string; type: AccountType; isMoney: boolean; system: string | null; debit: number; credit: number; balance: number };

/** Natural balance: assets/expenses = debit − credit; liabilities/equity/income = credit − debit. */
export const natural = (type: AccountType, debit: number, credit: number) => (type === "ASSET" || type === "EXPENSE" ? debit - credit : credit - debit);

/** Balances of every account for entries dated in [from, to). */
export async function balances(from?: Date, to?: Date): Promise<Bal[]> {
  await ensureChart();
  const where: Prisma.JournalLineWhereInput = from || to ? { entry: { date: { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) } } } : {};
  const [accounts, sums] = await Promise.all([
    db.account.findMany({ orderBy: { code: "asc" } }),
    db.journalLine.groupBy({ by: ["accountId"], where, _sum: { debit: true, credit: true } }),
  ]);
  const m = new Map(sums.map((x) => [x.accountId, x._sum]));
  return accounts.map((a) => {
    const d = toNum(m.get(a.id)?.debit ?? 0), c = toNum(m.get(a.id)?.credit ?? 0);
    return { id: a.id, code: a.code, name: a.name, type: a.type, isMoney: a.isMoney, system: a.system, debit: r2(d), credit: r2(c), balance: r2(natural(a.type, d, c)) };
  });
}

/** Profit & loss from the ledger for a period. */
export async function ledgerPL(from: Date, to: Date) {
  const b = await balances(from, to);
  const sys = (k: string) => b.find((x) => x.system === k)?.balance ?? 0;
  const sales = sys("SALES"), returns = -sys("SALES_RETURNS"), discounts = -sys("DISCOUNT");
  const netSales = r2(sales - returns - discounts);
  const delivery = sys("DELIVERY"), otherIncome = sys("OTHER_INCOME");
  const cogs = sys("COGS"), shrink = sys("SHRINK");
  const grossProfit = r2(netSales - cogs - shrink);
  const expenses = b.filter((x) => x.type === "EXPENSE" && x.system !== "COGS" && x.system !== "SHRINK" && x.balance !== 0);
  const totalExpenses = r2(expenses.reduce((s, x) => s + x.balance, 0));
  return { sales, returns, discounts, netSales, cogs, shrink, grossProfit, delivery, otherIncome, expenses, totalExpenses, netProfit: r2(grossProfit + delivery + otherIncome - totalExpenses) };
}

/** Balance sheet as at a moment (everything dated before `at`). */
export async function balanceSheet(at: Date) {
  const b = await balances(undefined, at);
  const assets = b.filter((x) => x.type === "ASSET" && x.balance !== 0);
  const liabilities = b.filter((x) => x.type === "LIABILITY" && x.balance !== 0);
  const equity = b.filter((x) => x.type === "EQUITY" && x.balance !== 0);
  const income = b.filter((x) => x.type === "INCOME").reduce((s, x) => s + x.balance, 0);
  const expense = b.filter((x) => x.type === "EXPENSE").reduce((s, x) => s + x.balance, 0);
  const retained = r2(income - expense); // profit to date not yet closed to capital
  const totalAssets = r2(assets.reduce((s, x) => s + x.balance, 0));
  const totalLiabilities = r2(liabilities.reduce((s, x) => s + x.balance, 0));
  const totalEquity = r2(equity.reduce((s, x) => s + x.balance, 0) + retained);
  return { assets, liabilities, equity, retained, totalAssets, totalLiabilities, totalEquity, balanced: Math.abs(totalAssets - totalLiabilities - totalEquity) < 0.01 };
}
