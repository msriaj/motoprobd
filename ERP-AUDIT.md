# MotoPro ERP audit — 12 Dec 2026

Scope: inventory, POS, online orders, purchases/suppliers, expenses, reports, roles. Code review + raw-database cross-checks + every admin page opened as Admin, Manager and Cashier. Nothing was changed. (Website/security audit is in `AUDIT.md`.)

**Overall:** the core is solid — stock can never go negative, the stock ledger matches product stock exactly for all 223 products, invoice numbers are safe under simultaneous sales, average cost is calculated correctly, and the dashboard/report numbers match the raw data to the taka (Dhaka time zone handled correctly). The gaps are mostly **accounting workflows a real shop needs**: returns, refunds, COD collection, write-offs and audit history.

> **Status 12 Dec 2026 (later):** all six "fix before going live" items are done — demo data cleared (backup in `backups/`), cancels/returns now issue credit notes (RET-…) instead of deleting invoices, counter returns screen, refunds recorded for paid orders, shipped orders come back via "Parcel came back" (restock + courier loss expense), cashier discount cap 10% + reason, only managers cancel confirmed/paid orders. Also fixed #12 dashboard counts and #13 orders crash. Tested end to end with `TEST_ERP=1 npx tsx scripts/test-erp-flow.ts` (28/28 pass; DB restored afterwards). Still open: "Should fix" #7–#11, #14 and the missing-features list.

---

## Fix before going live

| # | Problem | Example | Fix |
|---|---|---|---|
| 1 | **All 345 sales are demo data** ("Demo customer 1–4"), so every report, dashboard figure and customer total is fake. 1,047 units were "sold" without leaving stock. | Dashboard: profit this month ৳38,340 — all demo. | Clear demo sales/orders/purchase and reset invoice numbering before launch (ties in with the pending "remove demo products" decision). |
| 2 | **Cancelling an online order deletes its invoice**, which silently rewrites past months' profit and leaves a gap in invoice numbers. | INV-000001 has already disappeared this way. | Never delete: keep the invoice and add a reversing credit note dated the cancel day. |
| 3 | **No returns / exchanges.** Receipts promise "exchange within 7 days", but there's no way to record one. Staff can only "adjust stock +1", which puts the part back but keeps the money as a sale. | — | Sale-return screen linked to the original invoice: restock, refund or exchange, shows as negative sales in reports. |
| 4 | **Cancelling a paid (online-payment) order keeps it "Paid"** with no refund recorded, and removes the revenue — the money is held but invisible. | — | Require a refund entry (amount, method, date) → status Refunded. |
| 5 | **Cancelling a shipped order restocks immediately** while the parcel is still with the courier. Courier cost is never recorded. | — | Add "Returning → Returned" status; restock when the parcel physically comes back; record courier loss. |
| 6 | **Cashier can give any discount (even 100%) and cancel paid/shipped orders.** No reason recorded. | — | Cashier discount cap (e.g. 10%) + reason; only managers cancel confirmed orders. |

## Should fix

| # | Problem | Fix |
|---|---|---|
| 7 | **COD sales count as revenue when confirmed**, not when the cash arrives. No list of "cash still with courier", no courier settlement (Pathao/Steadfast pay out minus their fee). | COD receivable report + courier remittance entry; courier name & tracking number on orders. |
| 8 | **Damaged/lost stock doesn't reduce profit** — removing stock lowers stock value but no expense is posted. Reason is free text. | Reason list (Damage / Loss / Count / Found), store cost, "Stock shrinkage" line in P&L. |
| 9 | **196 Speedoz products have cost ৳0.** Fine if stock comes in through Purchases (cost is set then). If someone uses "Adjust stock +", they'd sell at 100% fake profit, and the next purchase averages against 0. | Require a unit cost on stock-in; flag/block selling items with cost 0. |
| 10 | **Managers can overwrite a product's cost** on the product form, replacing the calculated average; price changes aren't logged. | Cost read-only (set by purchases); price/cost history. |
| 11 | **Supplier side is thin:** payments can exceed what's owed (credit then disappears from Reports); no purchase return after receiving; payments can't be corrected; no supplier invoice no. or transport cost on purchases. | Purchase return, payment reversal, show supplier credit, landed cost into average cost. |
| 12 | **Dashboard counts are wrong** — "Low stock: 6 items" when it's really **195**; online orders card also capped at 6. | Use real counts (small fix). |
| 13 | **Orders page crashes** (error page) when the URL has an unknown status filter, e.g. `/admin/orders?status=X`. | Ignore unknown statuses (small fix). |
| 14 | "Top products" profit ignores discounts, so it doesn't match the P&L. | Spread invoice discount over its lines. |

## Minor
- Two managers receiving the same product at the same moment could lose one average-cost update (rare in one shop).
- Deactivating a product that still has stock drops it from stock valuation (none today).
- "Receive now" on a new purchase runs in two steps; if the second fails, a draft PO is left behind.
- Dashboard text: "1 invoices today".

## Missing features (ranked for a parts showroom)
1. **Returns / exchanges / invoice void** with credit note; refunds for online orders.
2. **COD & courier tracking:** courier, tracking no., cash-to-collect report, settlement.
3. **Day-close cash report:** opening cash, sales by method (cash/bKash/Nagad/card), till expenses, expected vs counted.
4. **Customer due / credit sales** (mechanics & garages): customer ledger, receive payment.
5. **Stock count screen** + per-product stock history (the history exists in the database but isn't shown).
6. **Audit log:** who changed prices/costs, gave discounts, cancelled, deleted expenses (expenses are hard-deleted today).
7. **Purchase returns, supplier statement**, supplier invoice no., transport cost.
8. **Excel/CSV export** (sales, stock, P&L) and **automatic database backups** — neither exists yet.
9. **Barcode labels** — 196 of 223 products have no barcode.
10. Reorder suggestions (low stock → draft purchase per supplier).
11. Split payment (e.g. cash + bKash).
12. VAT fields / Mushak-6.3 invoice, if the shop is VAT-registered.
13. **Per-size stock for helmets** — sizes currently share one stock count.

## Checked and fine
- **Roles:** Cashier reaches only Dashboard (no profit), POS, Orders, Sales, Customers; everything else → "access denied". Manager: everything except Users. Disabling a user works immediately.
- **Stock:** can't go negative even with simultaneous sales; ledger = stock for all 223 products; opening stock recorded.
- **Costing:** weighted-average formula correct; each sale stores its cost at the time; no product priced below cost (lowest margin 18.8%).
- **Numbers:** INV/ORD/PO numbering is safe under concurrency (only gaps come from #2).
- **Reports:** December so far — net sales ৳350,970, cost ৳255,430, gross ৳95,540, expenses ৳57,200, profit ৳38,340 — match raw SQL exactly; Dhaka midnight/month boundaries correct.
- **Suppliers:** balance due equals received purchases minus payments (Bangshal ৳51,250 = ৳51,250).
- **Pages:** all 32 admin pages + print pages load; bad IDs give a proper 404.

## Suggested order
1. Small fixes now: #12 dashboard counts, #13 crash, #6 cashier limits.
2. Before launch: #1 clear demo data, #2 + #4 + #5 cancel/refund done properly, #3 returns.
3. First month: #7 COD/courier, #8 write-offs, day-close report, backups + export.
4. Later: customer credit, barcode labels, audit log, supplier returns, VAT.
