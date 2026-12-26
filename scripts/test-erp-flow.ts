/**
 * End-to-end check of the ERP money/stock flows against the LOCAL database.
 * It writes real records, so only run it on a dev DB you can restore:  TEST_ERP=1 npx tsx scripts/test-erp-flow.ts
 */
import { db } from "@/lib/db";
import { createPurchase, receivePurchase } from "@/lib/services/purchases";
import { createPosSale } from "@/lib/services/sales";
import { createReturn, returnable } from "@/lib/services/returns";
import { placeOrder, setOrderStatus, markOrderPaid } from "@/lib/services/orders";
import { paySupplier } from "@/lib/services/purchases";
import { createExpense } from "@/lib/services/expenses";
import { transfer, ownerMoney, openingBalance } from "@/lib/services/money";
import { changeStock } from "@/lib/services/stock";
import { balances, ledgerPL, balanceSheet, acct } from "@/lib/services/ledger";
import { profitAndLoss } from "@/lib/services/reports";
import { toNum } from "@/lib/format";
import { saveTier, saveDealer, receiveDealerPayment, dealerStatement } from "@/lib/services/dealers";
import { dealerPrice } from "@/lib/wholesale";
import THANAS from "@/lib/thanas.json";

if (process.env.TEST_ERP !== "1" || process.env.NODE_ENV === "production") { console.log("Set TEST_ERP=1 (dev DB only)."); process.exit(0); }

const KUSHTIA = THANAS.Kushtia[0];
let fails = 0;
const ok = (cond: boolean, msg: string) => { console.log(`${cond ? "PASS" : "FAIL"}  ${msg}`); if (!cond) fails++; };
const expectErr = async (p: Promise<unknown>, re: RegExp, msg: string) => {
  try { await p; ok(false, `${msg} (no error)`); } catch (e) { ok(re.test(String((e as Error).message)), `${msg} → "${(e as Error).message}"`); }
};
const stock = async (id: string) => (await db.product.findUniqueOrThrow({ where: { id } })).stock;

async function main() {
  const admin = await db.user.findFirstOrThrow({ where: { role: "ADMIN" } });
  const cashier = await db.user.findFirstOrThrow({ where: { role: "CASHIER" } });
  const p = await db.product.findFirstOrThrow({ where: { isActive: true, sizes: "", sourceUrl: { not: null } }, orderBy: { salePrice: "asc" } });
  const price = toNum(p.salePrice);
  const from = new Date(Date.now() - 60_000), to = () => new Date(Date.now() + 60_000);
  console.log(`Product: ${p.name} price ${price}, stock ${p.stock}, cost ${toNum(p.costPrice)}`);

  // 1. Purchase 10 @ 60% of price → stock 10, cost set, supplier owes
  const sup = await db.supplier.create({ data: { name: "TEST supplier" } });
  const unit = Math.round(price * 0.6);
  const po = await createPurchase({ supplierId: sup.id, items: [{ productId: p.id, qty: 10, unitCost: unit }] });
  await receivePurchase(po.id, admin.id);
  ok(await stock(p.id) === p.stock + 10, "purchase receive adds 10 to stock");
  ok(toNum((await db.product.findUniqueOrThrow({ where: { id: p.id } })).costPrice) === unit, `average cost = ${unit} (was 0)`);
  ok(toNum((await db.supplier.findUniqueOrThrow({ where: { id: sup.id } })).balanceDue) === unit * 10, "supplier balance due = 10 × cost");

  // 2. Cashier discount rules
  await expectErr(createPosSale({ items: [{ productId: p.id, qty: 2 }], discount: price * 0.5, discountReason: "friend", paymentMethod: "CASH" }, cashier.id, "CASHIER"), /at most 10%/, "cashier 50% discount refused");
  await expectErr(createPosSale({ items: [{ productId: p.id, qty: 2 }], discount: 10, paymentMethod: "CASH" }, cashier.id, "CASHIER"), /reason/, "discount without reason refused");
  const disc = Math.floor(price * 2 * 0.1);
  const sale = await createPosSale({ items: [{ productId: p.id, qty: 2 }], discount: disc, discountReason: "regular mechanic", paymentMethod: "CASH" }, cashier.id, "CASHIER");
  ok(await stock(p.id) === p.stock + 8, "POS sale of 2 deducts stock");
  ok(sale.reason === "regular mechanic", "discount reason stored on invoice");

  // 3. Partial return: 1 of 2 → refund = price − half the discount, stock +1, invoice kept
  const ret = await db.$transaction((tx) => createReturn(tx, sale.id, { lines: [{ key: `${p.id}|${p.name}`, qty: 1 }], refundMethod: "CASH", reason: "wrong part", includeDelivery: false }, cashier.id));
  ok(ret.invoiceNo.startsWith("RET-") && ret.kind === "RETURN", `credit note ${ret.invoiceNo} created`);
  ok(Math.abs(toNum(ret.total) + (price - disc / 2)) < 0.01, `refund ${-toNum(ret.total)} = price − share of discount (${price - disc / 2})`);
  ok(await stock(p.id) === p.stock + 9, "returned item back in stock");
  ok(!!(await db.sale.findUnique({ where: { id: sale.id } })), "original invoice still exists");
  ok((await returnable(db, sale.id)).lines[0].left === 1, "only 1 left returnable");
  await expectErr(db.$transaction((tx) => createReturn(tx, sale.id, { lines: [{ key: `${p.id}|${p.name}`, qty: 2 }], refundMethod: "CASH", reason: "again", includeDelivery: false }, cashier.id)), /Only 1/, "can't return more than sold");

  // 4. Online COD order: confirm → cancel creates credit note incl. delivery, stock back, invoice kept
  const o = await placeOrder({ name: "Test Buyer", phone: "01700000999", address: "Road 1, Uttara", area: "HOME", district: "Dhaka", thana: "Adabor", note: "", paymentMethod: "COD", items: [{ productId: p.id, qty: 3 }] } as never);
  await setOrderStatus(o.id, "CONFIRMED", admin.id);
  ok(await stock(p.id) === p.stock + 6, "confirming online order deducts 3");
  await setOrderStatus(o.id, "CANCELLED", admin.id, { reason: "customer changed mind" });
  const oc = await db.order.findUniqueOrThrow({ where: { id: o.id }, include: { sale: { include: { returns: true } } } });
  ok(await stock(p.id) === p.stock + 9, "cancel puts the 3 back");
  ok(!!oc.sale && oc.sale.returns.length === 1 && toNum(oc.sale.returns[0].total) === -toNum(oc.total), "order invoice kept + full credit note (incl. delivery)");
  ok(oc.paymentStatus === "UNPAID", "unpaid COD needs no refund");

  // 5. Shipped order can't be "cancelled"; it comes back as RETURNED with courier loss
  const o2 = await placeOrder({ name: "Test Buyer", phone: "01700000999", address: "Road 1, Uttara", area: "HOME", district: "Kushtia", thana: KUSHTIA, note: "", paymentMethod: "COD", items: [{ productId: p.id, qty: 1 }] } as never);
  await setOrderStatus(o2.id, "CONFIRMED", admin.id); await setOrderStatus(o2.id, "SHIPPED", admin.id);
  await expectErr(setOrderStatus(o2.id, "CANCELLED", admin.id), /Cannot move/, "shipped order can't be cancelled");
  await setOrderStatus(o2.id, "RETURNED", admin.id, { courierLoss: 130 });
  ok(await stock(p.id) === p.stock + 9, "returned parcel restocked");
  ok(!!(await db.expense.findFirst({ where: { category: "Courier", amount: 130 } })), "courier loss booked as expense");

  // 6. Paid order: cancelling needs a refund method → REFUNDED
  const o3 = await placeOrder({ name: "Test Buyer", phone: "01700000999", address: "Road 1, Uttara", area: "HOME", district: "Dhaka", thana: "Adabor", note: "", paymentMethod: "SSLCOMMERZ", items: [{ productId: p.id, qty: 1 }] } as never);
  const o3o = await db.order.findUniqueOrThrow({ where: { id: o3.id } });
  await markOrderPaid(o3o.tranId!, "VAL-TEST", toNum(o3o.total)); // what the SSLCommerz callback does: pay + auto-confirm
  ok((await db.order.findUniqueOrThrow({ where: { id: o3.id } })).status === "CONFIRMED", "paid online order auto-confirmed");
  await expectErr(setOrderStatus(o3.id, "CANCELLED", admin.id), /refunded/, "paid order cancel without refund refused");
  await setOrderStatus(o3.id, "CANCELLED", admin.id, { refundMethod: "BKASH", reason: "part not available" });
  const o3b = await db.order.findUniqueOrThrow({ where: { id: o3.id } });
  ok(o3b.paymentStatus === "REFUNDED" && o3b.refundMethod === "BKASH" && toNum(o3b.refundAmount ?? 0) === toNum(o3b.total), "refund recorded (bKash, full amount)");

  // 7. Customer details not overwritten by someone else's checkout
  const c = await db.customer.findUniqueOrThrow({ where: { phone: "01700000999" } });
  ok(c.name === "Test Buyer", "first customer record kept");

  // 8. Ledger + P&L consistency
  const moves = await db.stockMovement.aggregate({ where: { productId: p.id }, _sum: { change: true } });
  ok((moves._sum.change ?? 0) === await stock(p.id), "stock = sum of stock movements");
  const pl = await profitAndLoss(from, to());
  const expectedNet = (price * 2 - disc) - (price - disc / 2); // POS sale − partial return; online orders fully reversed
  ok(Math.abs(pl.netSales - expectedNet) < 0.01, `P&L net sales ${pl.netSales} = ${expectedNet}`);
  ok(Math.abs(pl.cogs - unit) < 0.01, `P&L cost of goods ${pl.cogs} = 1 unit × ${unit}`);
  ok(pl.delivery === 0, "delivery reversed with the cancelled/returned orders");
  ok(pl.invoices === 4, `invoices counted ${pl.invoices} (credit notes excluded)`);

  // 9. Accounting: the ledger agrees with the operational data and always balances
  const lpl = await ledgerPL(from, to());
  ok(Math.abs(lpl.netSales - pl.netSales) < 0.01, `ledger net sales ${lpl.netSales} = report ${pl.netSales}`);
  ok(Math.abs(lpl.cogs - pl.cogs) < 0.01, `ledger COGS ${lpl.cogs} = report ${pl.cogs}`);
  ok(lpl.delivery === 0, "ledger delivery income reversed too");
  const bal = async (k: string) => (await balances()).find((a) => a.system === k)!.balance;
  const cashId = await acct(db, "CASH"), bankId = await acct(db, "BANK"), bkashId = await acct(db, "BKASH"), codId = await acct(db, "COD_REC");
  ok(await bal("CASH") === Math.round((price * 2 - disc) - (price - disc / 2)), `cash = POS sale − cash refund (${await bal("CASH")})`);
  ok(await bal("SSL_CLEAR") === toNum(o3o.total), "SSLCommerz holds the online payment");
  ok(await bal("BKASH") === -toNum(o3o.total), "bKash paid out the refund");
  ok(await bal("ADVANCE") === 0, "customer advances cleared");
  ok(await bal("COD_REC") === -130, "courier owes us −130 (kept its fee for the returned parcel)");
  ok(await bal("AP") === unit * 10, "payables = supplier due");

  await openingBalance(cashId, 5000, admin.id);
  await ownerMoney({ kind: "CAPITAL", accountId: bankId, amount: 20000 }, admin.id);
  await paySupplier({ supplierId: sup.id, amount: unit * 4, accountId: bankId, note: "part" }, admin.id);
  ok(toNum((await db.supplier.findUniqueOrThrow({ where: { id: sup.id } })).balanceDue) === unit * 6 && await bal("AP") === unit * 6, "supplier payment reduces due and payables");
  await db.$transaction((tx) => createExpense(tx, { category: "Rent", amount: 1500, paidFromId: cashId, userId: admin.id }));
  await expectErr(transfer({ fromId: cashId, toId: cashId, amount: 10 }, admin.id), /different/, "transfer to same account refused");
  await transfer({ fromId: cashId, toId: bankId, amount: 1000, fee: 10 }, admin.id);
  await transfer({ fromId: bankId, toId: codId, amount: 130 }, admin.id); // settle what the courier kept
  await ownerMoney({ kind: "DRAWINGS", accountId: bkashId, amount: 200 }, admin.id);
  await db.$transaction((tx) => changeStock(tx, { productId: p.id, change: -1, type: "ADJUSTMENT", note: "damaged", userId: admin.id }));
  const cashNow = Math.round((price * 2 - disc) - (price - disc / 2)) + 5000 - 1500 - 1000;
  ok(await bal("CASH") === cashNow, `cash book = ${cashNow}`);
  ok(await bal("BANK") === 20000 - unit * 4 + 990 - 130, "bank = capital − supplier + deposit after fee − courier settlement");
  ok(await bal("FEES") === 10 && await bal("SHRINK") === unit, "bank fee and damaged stock expensed");

  const all = await balances();
  const dr = all.reduce((s, a) => s + a.debit, 0), cr = all.reduce((s, a) => s + a.credit, 0);
  ok(Math.abs(dr - cr) < 0.01, `trial balance: debits ${dr} = credits ${cr}`);
  const inv = toNum((await db.$queryRaw<{ v: unknown }[]>`SELECT COALESCE(SUM(stock * "costPrice"),0) AS v FROM "Product"`)[0].v as number);
  ok(Math.abs(all.find((a) => a.system === "INVENTORY")!.balance - inv) < 0.01, `inventory in books = stock × cost (${inv})`);
  const bs = await balanceSheet(to());
  ok(bs.balanced, `balance sheet balances: assets ${bs.totalAssets} = liabilities ${bs.totalLiabilities} + equity ${bs.totalEquity}`);
  const l2 = await ledgerPL(from, to());
  ok(Math.abs(l2.netProfit - (l2.grossProfit + l2.delivery + l2.otherIncome - l2.totalExpenses)) < 0.01 && l2.totalExpenses === 130 + 1500 + 10, `net profit ${l2.netProfit} after rent, courier, fees`);
  const unbalanced = await db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM (SELECT "entryId" FROM "JournalLine" GROUP BY "entryId" HAVING SUM(debit) <> SUM(credit)) x`;
  ok(Number(unbalanced[0].n) === 0, "every journal entry balances on its own");

  // 10. Purchase with supplier discount + transport: cost shared over items, books still match
  const p2 = await db.product.findFirstOrThrow({ where: { isActive: true, id: { not: p.id }, stock: 0 }, orderBy: { salePrice: "asc" } });
  const apBefore = await bal("AP");
  const po2 = await createPurchase({ supplierId: sup.id, supplierRef: "CH-77", discount: 30, extraCost: 90,
    items: [{ productId: p.id, qty: 2, unitCost: 100 }, { productId: p2.id, qty: 4, unitCost: 50 }] });
  ok(toNum(po2.total) === 400 - 30 + 90 && po2.supplierRef === "CH-77", `purchase total = items 400 − 30 + 90 = ${toNum(po2.total)}`);
  await receivePurchase(po2.id, admin.id);
  const li = await db.purchaseItem.findMany({ where: { purchaseId: po2.id }, orderBy: { unitCost: "desc" } });
  ok(toNum(li[0].landedCost!) === 115 && toNum(li[1].landedCost!) === 57.5, `real cost per piece: ${toNum(li[0].landedCost!)} and ${toNum(li[1].landedCost!)} (60 shared by value)`);
  ok(toNum((await db.product.findUniqueOrThrow({ where: { id: p2.id } })).costPrice) === 57.5, "new product's cost = real cost 57.5");
  ok(Math.abs(await bal("AP") - apBefore - 460) < 0.01, "payables up by the purchase total 460");
  await expectErr(createPurchase({ supplierId: sup.id, discount: 500, items: [{ productId: p.id, qty: 1, unitCost: 100 }] }), /Discount must be less/, "discount bigger than items refused");
  await expectErr(createPurchase({ supplierId: sup.id, items: [{ productId: p.id, qty: 1, unitCost: 10 }, { productId: p.id, qty: 2, unitCost: 10 }] }), /twice/, "same product twice refused");
  const inv2 = toNum((await db.$queryRaw<{ v: unknown }[]>`SELECT COALESCE(SUM(stock * "costPrice"),0) AS v FROM "Product"`)[0].v as number);
  ok(Math.abs((await bal("INVENTORY")) - inv2) < 0.05, `inventory in books ${await bal("INVENTORY")} = stock × cost ${inv2}`);
  ok((await balanceSheet(to())).balanced, "balance sheet still balances");

  // 11. Wholesale: tier % off PROFIT, credit sale, limit, payment, return to account, statement
  ok(dealerPrice(1000, 800, 25) === 950 && dealerPrice(1000, 800, 100) === 800 && dealerPrice(100, 120, 50) === 100 && dealerPrice(1000, 0, 40) === 1000, "dealer price: % off profit only, never below cost, retail when cost unknown");
  const p2now = await db.product.findUniqueOrThrow({ where: { id: p2.id } });
  const dp = dealerPrice(toNum(p2now.salePrice), toNum(p2now.costPrice), 25);
  const D = Math.min(150, Math.floor(dp)); // part of the first invoice left on account (fills the limit exactly)
  const tier = await saveTier(null, { name: "TEST tier", discountPct: 25 });
  const arStart = await bal("AR");
  const dl = await saveDealer(null, { name: "Karim", shopName: "TEST Motors", phone: "01999000111", tierId: tier.id, creditLimit: 300 + D, openingDue: 300 }, admin.id);
  ok(toNum(dl.balanceDue) === 300 && await bal("AR") === arStart + 300, "opening due 300 owed and in dealer dues account");
  const ws = await createPosSale({ items: [{ productId: p2.id, qty: 2 }], paymentMethod: "CASH", dealerId: dl.id, paidNow: dp * 2 - D }, cashier.id, "CASHIER");
  const wsi = await db.saleItem.findFirstOrThrow({ where: { saleId: ws.id } });
  ok(toNum(wsi.price) === dp && toNum(wsi.listPrice!) === toNum(p2now.salePrice) && ws.tierName === "TEST tier", `sold at dealer price ${dp} (retail ${toNum(p2now.salePrice)}, cost ${toNum(p2now.costPrice)})`);
  ok(toNum(ws.dueAmount) === D && toNum((await db.customer.findUniqueOrThrow({ where: { id: dl.id } })).balanceDue) === 300 + D && await bal("AR") === arStart + 300 + D, `${D} put on account → owes ${300 + D} (at the limit)`);
  await expectErr(createPosSale({ items: [{ productId: p2.id, qty: 1 }], paymentMethod: "CASH", dealerId: dl.id, paidNow: 0 }, cashier.id, "CASHIER"), /credit limit/, "cashier can't go over the limit");
  await expectErr(createPosSale({ items: [{ productId: p2.id, qty: 1 }], paymentMethod: "CASH", dealerId: dl.id, paidNow: 0 }, admin.id, "ADMIN"), /Allow over limit/, "manager must tick allow-over-limit");
  const ws2 = await createPosSale({ items: [{ productId: p2.id, qty: 1 }], paymentMethod: "CASH", dealerId: dl.id, paidNow: 0, allowOverLimit: true }, admin.id, "ADMIN");
  ok(ws2.paymentMethod === "CREDIT" && toNum(ws2.dueAmount) === dp, "all-credit invoice is marked On account");
  const cashB = await bal("CASH");
  await receiveDealerPayment({ customerId: dl.id, amount: 200, accountId: cashId }, cashier.id);
  ok(await bal("CASH") === cashB + 200, "dealer payment goes into cash");
  const rl = await returnable(db, ws.id);
  await db.$transaction((tx) => createReturn(tx, ws.id, { lines: [{ key: rl.lines[0].key, qty: 1 }], refundMethod: "CREDIT", reason: "wrong part", includeDelivery: false }, admin.id));
  const owes = 300 + D + dp - 200 - dp;
  const dNow = await db.customer.findUniqueOrThrow({ where: { id: dl.id } });
  ok(toNum(dNow.balanceDue) === owes && await bal("AR") === arStart + owes, `after payment and return to account dealer owes ${owes}`);
  const st = await dealerStatement(dl.id);
  ok(st.closing === owes && st.rows.length === 5, `statement closing ${st.closing} matches (${st.rows.length} lines)`);
  await saveDealer(dl.id, { name: "Karim", shopName: "TEST Motors", phone: "01999000111", tierId: tier.id, creditLimit: 300 + D, openingDue: 100 }, admin.id);
  ok(toNum((await db.customer.findUniqueOrThrow({ where: { id: dl.id } })).balanceDue) === owes - 200 && await bal("AR") === arStart + owes - 200, "lowering opening due posts only the difference");
  const walkin = await createPosSale({ items: [{ productId: p2.id, qty: 1 }], paymentMethod: "CASH" }, cashier.id);
  const wl = await returnable(db, walkin.id);
  await expectErr(db.$transaction((tx) => createReturn(tx, walkin.id, { lines: [{ key: wl.lines[0].key, qty: 1 }], refundMethod: "CREDIT", reason: "test", includeDelivery: false }, admin.id)), /Only a dealer/, "walk-in invoice can't be returned to an account");
  const dues = toNum((await db.customer.aggregate({ where: { isDealer: true }, _sum: { balanceDue: true } }))._sum.balanceDue ?? 0);
  ok(Math.abs(await bal("AR") - dues) < 0.01, `dealer dues in books ${await bal("AR")} = sum of what dealers owe ${dues}`);
  ok((await balanceSheet(to())).balanced, "balance sheet still balances after wholesale");
  const ub = await db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM (SELECT "entryId" FROM "JournalLine" GROUP BY "entryId" HAVING SUM(debit) <> SUM(credit)) x`;
  ok(Number(ub[0].n) === 0, "every journal entry still balances");

  console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED");
  process.exit(fails ? 1 : 0);
}
main();
