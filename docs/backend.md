# Divy Darshan backend

The API lives in `app/api/v1/*` (Next.js route handlers). It uses a Postgres database: Neon in production, PGlite on your laptop.

**Launch scope: Puja and Bhet only.** Siddha Store, Panchang, Rashifal, Gyan, Blogs and Festivals were taken out of the site, the API and the database. Their code is kept in `archive/removed-features/` (see its README) to bring back later.

- **Database:** Neon Postgres through `@neondatabase/serverless`, with Drizzle ORM. The schema is in `db/schema.ts`.
- **Validation:** Zod.
- **Money:** always in **paise** (₹1 = 100).
- **Errors:** every error has the shape `{ "error": { "code", "message", "details?" } }`.

## 1. Set up the Neon database (Vercel)

1. In the Vercel dashboard, open the project and go to **Storage → Create Database → Neon (Serverless Postgres)**. Connect it to the project. Vercel then adds `DATABASE_URL` (and related variables) to the project.
2. Add the other environment variables (Settings → Environment Variables):

   | Variable | Value |
   |---|---|
   | `OTP_SECRET` | a long random string (`openssl rand -hex 32`) |
   | `EMAIL_PROVIDER` | `smtp` |
   | `SMTP_HOST`, `SMTP_PORT` | `smtp.gmail.com`, `465` (Google Workspace / Gmail) |
   | `SMTP_USER`, `SMTP_PASS` | the mailbox (e.g. `info@digitalboosts.com`) and its Google App Password |
   | `EMAIL_FROM` | e.g. `Divy Darshan <info@digitalboosts.com>` |
   | `PAYMENT_PROVIDER` | `razorpay` |
   | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | from the Razorpay dashboard → API keys |
   | `RAZORPAY_WEBHOOK_SECRET` | the secret you set on the webhook (step 4) |
   | `ADMIN_EMAILS` | admin email addresses, comma-separated |
   | `CRON_SECRET` | a random string; Vercel Cron sends it automatically |
   | `SHIPPING_FEE_PAISE`, `FREE_SHIPPING_ABOVE_PAISE` | optional, e.g. `4900` and `49900` |

   In production the app refuses to start a request with `EMAIL_PROVIDER=console` or `PAYMENT_PROVIDER=mock`.
3. Create the tables. Run this once, and again after every schema change:

   ```bash
   vercel env pull .env.local            # pulls DATABASE_URL from Vercel
   npm run db:migrate
   npm run db:seed                       # optional: sample data (only if the DB is empty)
   ```

4. Add a webhook in Razorpay (Settings → Webhooks):
   - URL: `https://<your-domain>/api/v1/payments/webhook`
   - Events: `payment.captured`, `order.paid`, `payment.failed`
5. The cron in `vercel.json` runs `/api/v1/cron/expire-orders` daily at 09:00 IST. It marks unpaid orders older than 24 hours as failed.

## 2. Local development

`.env.local` (not committed):

```
DATABASE_URL=pglite:./.data/pglite      # in-process Postgres stored in .data/, no server needed
OTP_SECRET=anything
EMAIL_PROVIDER=console                  # OTP is printed and returned as devCode
PAYMENT_PROVIDER=mock                   # pay with signature "mock_signature"
ADMIN_EMAILS=admin@example.com
CRON_SECRET=local-cron-secret
```

Then:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

PGlite allows only one process at a time. **Stop `npm run dev` before running `db:migrate` or `db:seed`.** To develop against Neon instead, put the Neon `DATABASE_URL` in `.env.local`.

After changing `db/schema.ts`:
1. Run `npm run db:generate`. This writes a new SQL file in `db/migrations`. Commit it.
2. Run `npm run db:migrate`.

## 3. Auth

Login is by email OTP (the code is emailed over SMTP):

1. `POST /auth/otp/send {email}` sends a code.
   - Limits: one request every 30 s, 5 per hour per email, 20 per hour per IP.
   - The code expires in 5 minutes.
2. `POST /auth/otp/verify {email, code, name?}` logs the user in.
   - It sets the `dd_session` cookie (30 days) and also returns `token`.
   - A code allows at most 5 wrong attempts.

Web clients use the cookie. Mobile apps send `Authorization: Bearer <token>`. Addresses listed in `ADMIN_EMAILS` become admins when they log in.

## 4. Endpoints (prefix `/api/v1`)

Every list takes `?page=&limit=`. Content lists also take `?lang=hi|bn|gu|kn|ml|mr|ta|te`. Translations come from each row's `translations` column.

**Public catalogue**

| Method & path | Notes |
|---|---|
| GET `/health` | checks the DB connection |
| GET `/home` | upcoming pujas, bhet offerings, testimonials, counts |
| GET `/deities`, `/puja-categories` | |
| GET `/pujas` | `?q=&deity=&temple=&category=&featured=&upcoming=` |
| GET `/pujas/:slug` | packages, events (with `seatsLeft`), add-ons, rating, reviews |
| GET/POST `/pujas/:slug/reviews` | posting needs a paid booking; admin approves |
| GET `/temples`, `/temples/:slug` | |
| GET `/offerings`, `/offerings/:slug` | bhet: chadhava, daan, prasad, seva |
| GET `/reviews` | featured testimonials |

**Logged-in user**

| Method & path | Notes |
|---|---|
| POST `/auth/logout` | |
| GET/PATCH `/me` | name, email, gotra, dateOfBirth, language |
| GET/POST `/me/addresses`, PATCH/DELETE `/me/addresses/:id` | |
| GET/POST `/me/wishlist`, DELETE `/me/wishlist/:id` | `{itemType: puja\|offering, refId}` |
| POST `/orders/quote` | prices a cart without saving it |
| POST `/coupons/validate` | |
| POST `/orders` | creates an order plus a Razorpay order; returns `payment` for Checkout |
| GET `/orders`, `/orders/:id` | the receipt: items, puja video, tracking, payments |
| POST `/orders/:id/cancel` | only unpaid orders |
| POST `/payments/verify` | `{orderId, providerOrderId, paymentId, signature}` after Checkout |
| GET/POST `/support` | POST also works without login |

The cart is the body of `POST /orders` and `POST /orders/quote`:

```json
{
  "items": [
    { "type": "puja", "packageId": "…", "eventId": "…",
      "devotees": [{ "name": "Ram Kumar", "gotra": "Kashyap" }],
      "sankalp": "…", "addOns": [{ "offeringId": "…", "quantity": 1 }] },
    { "type": "offering", "offeringId": "…", "quantity": 1 }
  ],
  "couponCode": "WELCOME10",
  "addressId": "…",
  "contactPhone": "9876543210"
}
```

`addressId` (a saved address from `/me/addresses`) is required when an item ships (prasad).

The payment flow:
1. `POST /orders` returns `payment.providerOrderId`.
2. Open Razorpay Checkout with `RAZORPAY_KEY_ID` and that order id.
3. On success, send `razorpay_order_id`, `razorpay_payment_id` and `razorpay_signature` to `/payments/verify`.
4. The webhook confirms the payment as well, so the order is marked paid even if the browser is closed. Marking an order paid is idempotent: it reserves the puja slot and counts the coupon use exactly once.

**Admin** (role `admin`)

| Method & path | Notes |
|---|---|
| GET `/admin/stats` | revenue, today's orders, open tickets, reviews awaiting approval… |
| GET/POST `/admin/:resource` | `?q=` search |
| GET/PATCH/DELETE `/admin/:resource/:id` | full CRUD |
| GET `/admin/orders` | `?status=&q=&attention=true` |
| GET/PATCH `/admin/orders/:id` | `status` (processing/completed/cancelled), `notes`, `clearAttention` |
| PATCH `/admin/orders/:id/items/:itemId` | `fulfilmentStatus`, `videoUrl`, `trackingNumber`, `trackingUrl` |
| POST `/admin/orders/:id/refund` | refunds through Razorpay; frees the puja slot |

Resources for `/admin/:resource`:
- **Catalogue:** `deities`, `temples`, `puja-categories`, `pujas`, `puja-packages`, `puja-events`, `offerings` (bhet), `coupons`
- **Moderation and people:** `reviews`, `support-tickets`, `users`

An order gets `needsAttention` when it was paid but something needs a human. For example, the puja event filled up while the devotee was paying, or the amount paid didn't match. Admins see these orders with `?attention=true`.

## 5. Old backend cut off

- **API:** the reference pages' JavaScript used to call the old site's API. Those URLs now point to this site's `/api/...`. Any path outside `/api/v1` gets `503 {"error":{"code":"not_available"}}` from `app/api/[...path]/route.ts`. Nothing is proxied to another server.
- **Trackers:** the pages carry a `Content-Security-Policy` (see `next.config.mjs`). It allows only this site, Google Fonts, YouTube embeds, the image CDN and Razorpay. It blocks the old trackers left in the pages: Google Tag Manager, Facebook Pixel, PostHog and MoEngage.
- **Links:** links to the old domain are rewritten to `SITE_URL` (or relative links) when pages are served.
- **Switched-off sections:** `/siddha-store`, `/panchang`, `/rashifal`, `/gyan`, `/blog(s)` and `/festivals` (in every language) redirect to the home page (`next.config.mjs`). The theme hides every link to them, and any section or footer group that only points to them (`public/assets/theme/divydarshan.css` §14 and `divydarshan.js`).

## 6. Still to do outside the code

- The current site pages are the static design reference. Their JavaScript still calls the old API. A new frontend, or an admin panel, has to call these `/api/v1` endpoints.
- The seed data is placeholder ("Sample …"). Replace it with real temples, pujas, prices and content through the admin API.
- Reference data: `python3 scripts/extract-reference.py` builds `data/reference/pujas.*` and `bhet.*` from the saved pages, and `scripts/import-reference.ts` loads them as drafts (`isActive: false`) through the admin API.
