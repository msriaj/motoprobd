# MotoPro site audit — 12 Dec 2026

Scope: storefront + ERP, before launch. Tested on a **production build** (`next build` + `next start`) on a phone-size screen (375×812), plus a code review of auth, server actions and payments. Nothing was changed while auditing.

**Overall:** the build is clean, every page works (437 shop links checked, all 200, no missing images), pages are fast to generate (5–70 ms) and JavaScript is small (~110 kB per page). The big problems are **one real security hole**, **very heavy product images**, and **no sellable stock**.

> **Status 12 Dec 2026 (later):** fixed #1 search script injection, #3 images (home photos 6.1 MB → ~0.3 MB), #4 login limit (5 tries / 15 min) + constant-time check, #5 print pages check login, #6 security headers, #7 random payment IDs, #8 checkout/track rate limits, 50-item cap, no overwriting saved customers; #15 size/URL checks. Still open: #2 stock (receive via Purchases), captcha (needs Cloudflare Turnstile keys), SEO #9–#12, upgrades #16, server #17.

---

## Must fix before launch

| # | Area | Problem | Fix |
|---|---|---|---|
| 1 | Security — **High** | **Search box script injection.** A link like `/shop?q=</script><script>…` runs attacker code on motoprobd.com (confirmed). If a staff member opens it while logged in, it can act in the admin as them, e.g. create a new admin account. Same weakness in the product and home page Google data (JSON-LD). | Escape `<` in all 3 JSON-LD blocks (`bits.tsx:16`, `product/[slug]/page.tsx:56`, `(shop)/page.tsx:60`); add a Content-Security-Policy. |
| 2 | Business | **Nothing to sell.** 0 of the 196 Speedoz products have stock (imported with stock 0); the only in-stock items are the 27 demo products. Every helmet/GPX page shows "Out of stock". | Receive stock via **Purchases** (sets stock and cost), or decide on the demo products (pending question). |
| 3 | Speed — **High** | **Home page downloads 6.3 MB on a phone** — 48 product photos, all loaded at once, up to 490 KB each (106 are PNG, 12 wider than 1200 px). Product page 1.4 MB, shop page 0.9 MB. On Bangladeshi mobile data that's slow and costly. | Use `next/image` (auto WebP, right size per screen, lazy loading) or pre-convert to ~600 px WebP. Expect home ≈ 0.5 MB. |
| 4 | Security — Medium | **Staff login has no brute-force limit**, and the 3 login emails are public in the GitHub repo. Wrong-email logins also answer faster than wrong-password ones (reveals valid emails). | Limit to ~5 tries / 15 min per IP + email; constant-time check; change seeded passwords; consider 2-step login for Admin. |
| 5 | Security — Medium | **Print pages** (receipt, packing slip, batch slips) only check login in the layout; a disabled employee with a fresh session could still fetch them. | Add `requireUser()` at the top of each print page. |
| 6 | Security — Medium | **No security headers** (no CSP, clickjacking protection, HSTS…); `X-Powered-By: Next.js` is shown. | Add headers in `next.config.ts`, `poweredByHeader: false`. |
| 7 | Security — Medium | **SSLCommerz fail/cancel callbacks** trust the request: payment IDs are guessable (order no. + timestamp), so someone could mark orders "payment failed" and find order pages (name, address). | Random transaction ID; verify SSLCommerz signature before changing status. |
| 8 | Security — Medium | **Fake orders / spam:** no rate limit or captcha on checkout; a checkout with someone else's phone overwrites that customer's saved name/address. **Track order** can be brute-forced with a known phone. | Rate-limit checkout + track; Cloudflare Turnstile; don't overwrite existing customer details from checkout; mask address on public order page. |

## Should fix

| # | Area | Problem | Fix |
|---|---|---|---|
| 9 | SEO | **No share image** (`og:image`) on any page — WhatsApp/Facebook links show no picture. | Product photo as og:image on product pages; logo banner elsewhere. |
| 10 | SEO | **Brand repeated in 83 product titles**, e.g. "TORQ TORQ EXO Gradefront…". | Don't prefix brand when the name already starts with it. |
| 11 | SEO | Home and cart have **no canonical**; cart reuses the home title. Product description reads "for Universal (all riders)". | Add canonicals; own cart title; nicer wording for universal parts. |
| 12 | SEO | Sitemap/robots/canonicals use `APP_URL`; if it's unset on the server they'll point to localhost. | Set `APP_URL=https://motoprobd.com` in production `.env` (deploy checklist). |
| 13 | Data | 27 demo products have no photo. | Resolved by the demo-product decision. |
| 14 | ERP | Cashier can give **any discount (even 100%)** and **cancel paid/shipped online orders**. | Cap cashier discount (e.g. 10%); only managers cancel paid orders. |
| 15 | Security — Low | Logout doesn't kill a copied session (valid ≤12 h); free-text "size" accepted on non-helmet items; brand logo URL accepts `//other-site`. | Session version column; reject size when product has none; stricter URL check. |
| 16 | Dependencies | `npm audit`: 5 high / 1 moderate, all in build tools (postcss via Next, Prisma CLI) — not reachable by visitors. | Upgrade Next 16 / Prisma 7 later as a planned task. |
| 17 | Server | Local DB uses the dev password from `docker-compose.yml` and listens on all network interfaces. | Strong DB password in production; bind Postgres to 127.0.0.1. |

## Checked and fine
- Every admin page and action checks the user's role in the database (cashier can't reach products, purchases, reports, users…); disabling a user takes effect immediately.
- Checkout takes prices, stock and delivery charge from the database, never from the browser; quantities 1–50; stock can't go negative.
- SSLCommerz success/IPN validate the payment with SSLCommerz, check amount + currency, and can't be replayed.
- No open redirects; product descriptions are shown as plain text; logo SVGs contain no scripts; `.env` was never committed to GitHub.
- Phone layout: no sideways scrolling, no layout shift (CLS 0), first content ~0.3 s locally, 16 px inputs, number keypad for phone field, one `<h1>` per page, all images have alt text.
- Product pages have Google Product + Breadcrumb data with price and stock status; sitemap lists 222 products + 10 categories; robots blocks admin/cart/checkout.
- Empty cart and checkout validation behave correctly.

## Suggested order
1. #1 XSS + #5 print auth + #6 headers (small code changes, same day).
2. #3 images (biggest user-visible win).
3. #4, #7, #8 login/payment/checkout hardening.
4. #2 stock, then SEO polish #9–#12 before submitting to Google.
