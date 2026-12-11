# MotoPro — ERP + Online Shop

Motorcycle parts showroom system for **motoprobd.com** (House 25, Road 09, Sector 15, Uttara, Dhaka).
One Next.js app: public shop at `/`, staff ERP at `/admin`. See [ARCHITECTURE.md](ARCHITECTURE.md).

## Run locally

Requires Node 20+ and Docker.

```bash
npm install
docker compose up -d          # PostgreSQL on localhost:5432
cp .env.example .env          # then set AUTH_SECRET (openssl rand -hex 32)
npx prisma migrate dev        # create tables
npm run db:seed               # demo categories, parts, suppliers, users
npm run dev                   # http://localhost:3000
```

ERP login: http://localhost:3000/admin with admin@, manager@ or cashier@motoprobd.com.
Their password is `SEED_PASSWORD` from your `.env`; if it's empty, `db:seed` prints a random one for each.
**Change these passwords after first login, and never commit `.env`.**

## Modules

| Area | Path | Roles |
|---|---|---|
| Dashboard | `/admin` | all (profit & stock value hidden from cashier) |
| POS counter sale + printable invoice | `/admin/pos` | all |
| Online orders (confirm → ship → deliver / cancel) | `/admin/orders` | all |
| Sales & invoices | `/admin/sales` | all |
| Inventory, stock adjustment, stock history | `/admin/products` | admin, manager |
| Purchases (receive goods → stock + supplier due) | `/admin/purchases` | admin, manager |
| Suppliers & payments | `/admin/suppliers` | admin, manager |
| Expenses | `/admin/expenses` | admin, manager |
| Reports: P&L, daily sales, top parts, stock value | `/admin/reports` | admin, manager |
| Users & roles | `/admin/users` | admin |
| Shop, product pages, cart, checkout, order tracking | `/`, `/shop`, `/product/…`, `/track` | public |

Business rules live in `src/lib/services/` (stock, sales, orders, purchases, reports).
Every stock change goes through `changeStock()` and is logged in `StockMovement`.

## Payments

- **Cash on delivery** — order is PENDING; staff confirm it (stock deducted, invoice created). Marked PAID on delivery.
- **SSLCommerz** — set `SSLCOMMERZ_STORE_ID` / `SSLCOMMERZ_STORE_PASSWORD` in `.env`.
  Free sandbox account: https://developer.sslcommerz.com/registration/ . Keep `SSLCOMMERZ_SANDBOX="true"` until your live
  merchant account is approved. The option shows as "coming soon" in checkout until credentials are set.
  Callbacks: `/api/sslcommerz/success|fail|cancel|ipn`. Every payment is re-validated with SSLCommerz server-side;
  `APP_URL` must be the public https URL so SSLCommerz can reach the IPN.

## Deploy (VPS example)

1. Ubuntu VPS with Node 20, PostgreSQL 16, Nginx, and a process manager (pm2 or systemd).
2. Point **motoprobd.com** DNS (Namecheap → Advanced DNS) A record to the VPS IP; add HTTPS with Certbot.
3. Set production `.env` (`DATABASE_URL`, strong `AUTH_SECRET`, `APP_URL=https://motoprobd.com`, SSLCommerz live keys, `SSLCOMMERZ_SANDBOX="false"`).
4. `npm ci && npx prisma migrate deploy && npm run build && npm start` (behind Nginx on port 3000).
5. Create real staff users in `/admin/users`, then disable the demo users.
