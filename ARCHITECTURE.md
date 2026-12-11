# MotoPro — ERP + E‑commerce Architecture

Motorcycle parts showroom, House 25, Road 09, Sector 15, Uttara, Dhaka.
Domain: **motoprobd.com**

## 1. Overview

One Next.js application serves both the public shop and the staff ERP, backed by one PostgreSQL database. Online orders and showroom (POS) sales use the same product catalog and the same stock, so stock is always correct across both channels.

```
                    ┌──────────────────────── motoprobd.com ────────────────────────┐
  Customers  ─────▶ │  Storefront  (/ , /shop, /product/[slug], /cart, /checkout)    │
                    │                                                               │
  Staff      ─────▶ │  ERP Admin   (/admin/*)  — login required, role based          │
                    │                                                               │
                    │  Server Actions + API routes  (/api/sslcommerz/*)              │
                    │            │                                                  │
                    │       Service layer (src/lib/services)                        │
                    │   stock · sales · purchases · accounts · orders               │
                    │            │  Prisma ORM                                      │
                    └────────────┼──────────────────────────────────────────────────┘
                                 ▼
                          PostgreSQL 16                SSLCommerz (payment gateway)
```

## 2. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 15 (App Router, TypeScript) | Storefront (SEO, server rendering) and admin in one codebase |
| UI | Tailwind CSS | Fast, mobile‑first |
| Database | PostgreSQL 16 | Reliable transactions for stock and money |
| ORM | Prisma | Typed queries, migrations |
| Auth | bcrypt password hash + signed JWT cookie (jose) | Simple, no external service |
| Validation | Zod | All form / API input checked on the server |
| Payments | Cash on Delivery + SSLCommerz (cards, bKash, Nagad, Rocket, net banking) | Standard in Bangladesh |
| Dev DB | Docker Compose | One command to run Postgres locally |
| Hosting (prod) | VPS (e.g. DigitalOcean/Contabo/local BD VPS) with Node + Postgres + Nginx, or Vercel + managed Postgres | |

## 3. Modules

### Storefront (public)
- Home: featured parts, categories, shop‑by‑bike‑brand
- Shop: search, filter by category / bike brand & model / price, in‑stock only
- Product page: price (৳), stock status, compatible bikes, SEO title/description
- Cart (browser storage) → Checkout (name, phone, address, area) → **COD** or **SSLCommerz**
- Order tracking by order number + phone

### ERP (staff, /admin)
1. **Dashboard** — today's sales, online orders pending, low‑stock list, month profit
2. **Inventory & stock** — products (SKU, barcode, brand, compatible bikes, cost, price, reorder level), categories, stock adjustments (damage, count correction), full stock movement history
3. **POS / showroom sales** — search by name/SKU/barcode, cart, discount, cash / card / bKash, walk‑in or saved customer, printable invoice
4. **Online orders** — list, status flow (Pending → Confirmed → Shipped → Delivered / Cancelled), payment status
5. **Purchases & suppliers** — suppliers, purchase orders, receive goods (adds stock, updates cost), supplier payments and dues
6. **Accounts & reports** — expenses by category (rent, salary, utility…), sales report, profit & loss (revenue − cost of goods − expenses), stock valuation, supplier dues
7. **Users** — roles: ADMIN (everything), MANAGER (no user management), CASHIER (POS + orders only)

## 4. Data model (main tables)

```
User(id, name, email, passwordHash, role)
Category(id, name, slug)
Product(id, sku, barcode, name, slug, description, categoryId, brand,
        compatibleBikes, costPrice, salePrice, stock, reorderLevel, imageUrl, isActive)
StockMovement(id, productId, change(+/-), type[PURCHASE|SALE|ONLINE_ORDER|ADJUSTMENT|RETURN],
              refId, note, createdAt, userId)
Customer(id, name, phone, email, address)
Supplier(id, name, phone, address, balanceDue)
Purchase(id, supplierId, status[ORDERED|RECEIVED], total, paid, items → PurchaseItem)
SupplierPayment(id, supplierId, amount, method, date)
Sale(id, invoiceNo, channel[POS|ONLINE], customerId, subtotal, discount, total,
     paymentMethod, cashierId, items → SaleItem(productId, qty, price, cost))
Order(id, orderNo, customer info, shippingAddress, area, deliveryCharge, total,
      paymentMethod[COD|SSLCOMMERZ], paymentStatus, status, tranId, saleId, items → OrderItem)
Expense(id, category, amount, note, date, userId)
```

Key rules:
- **Every stock change writes a StockMovement row** inside the same database transaction, so stock can always be audited.
- Sale items store the **cost at time of sale**, so profit reports stay correct after cost prices change.
- Online orders reserve nothing until **Confirmed** (COD) or **paid** (SSLCommerz); then stock is deducted and a Sale with channel ONLINE is recorded, so reports cover both channels.
- Money stored as integer‑safe Decimal(12,2).

## 5. Payment flow (SSLCommerz)

```
Checkout → create Order (PENDING, UNPAID) → POST SSLCommerz init API → redirect customer to gateway
   gateway → /api/sslcommerz/success|fail|cancel  (customer redirect)
   gateway → /api/sslcommerz/ipn                  (server‑to‑server notice)
Server validates every success/IPN with SSLCommerz Validation API (val_id, amount, currency)
   → mark PAID + CONFIRMED, deduct stock — only once, even if both success and IPN arrive
```
Sandbox credentials in `.env` for testing; live store ID/password after SSLCommerz merchant approval (needs trade license, bank account, website live).

## 6. Folder structure

```
prisma/schema.prisma, seed.ts
src/app/(shop)/...           storefront pages
src/app/admin/...            ERP pages (protected by middleware)
src/app/api/sslcommerz/...   payment callbacks
src/lib/db.ts                Prisma client
src/lib/auth.ts              login, session, roles
src/lib/services/*.ts        stock, sales, purchases, orders, reports (business rules live here)
src/components/...           shared UI
```

## 7. Security
- Admin routes protected by middleware + role checks in every server action
- Passwords hashed (bcrypt); HTTP‑only, secure session cookie
- All inputs validated with Zod; Prisma prevents SQL injection
- Payment amounts always taken from the database, never from the browser; every gateway callback re‑validated

## 8. Later phases
- Delivery courier integration (Pathao / Steadfast / RedX)
- SMS order notifications (BD SMS gateway)
- Bangla language toggle
- Product image uploads to cloud storage
- Barcode label printing, multiple branches/warehouses
