# Go-live checklist

Work through this top to bottom. Nothing here needs code changes.

## 1. Settings (Vercel > Project > Environment Variables)
Run `npm run check:golive` with the production values loaded. It lists every **MUST** (blocks launch) and **SHOULD** item.
- Real `NEXT_PUBLIC_SITE_URL` (https, no trailing slash), phone, WhatsApp, email, address, `SELLER_GSTIN`, `SELLER_STATE_CODE`.
- New random `ADMIN_JWT_SECRET`, `CUSTOMER_JWT_SECRET`, `CRON_SECRET` (32+ characters each).
- Payments: live Razorpay key, secret and webhook secret (webhook URL: `/api/webhooks/razorpay`), or `UPI_VPA` for manual UPI.
- Messages: `RESEND_API_KEY` + `EMAIL_FROM`, `OWNER_NOTIFY_EMAIL`; optional WhatsApp and SMS keys.
- `NEXT_PUBLIC_GA_ID` for analytics, Turnstile keys for spam protection.

## 2. Content
- Replace every `SAMPLE ...` product and blog post in the admin with real ones (real photos, prices, HSN, GST rate, stock).
- Delivery zones, store details (Admin > Store details), policies pages read by a person.
- `npm run check:site` against the live address: no broken links, no placeholder text, exit code 0.

## 3. Accounts and people
- Log in as the seeded owner, change the password, then remove `ADMIN_SEED_PASSWORD` from the environment.
- Admin > Staff: give each person their own login (Support for order handling, Manager for catalogue and money).

## 4. Money flow test (live keys, small amount)
1. Place a real order of the cheapest product. Pay it. Confirm it shows Paid and the invoice opens.
2. Mark processing, add courier tracking, mark shipped. Confirm the customer message and order page.
3. Record a refund for it (Admin > order > Refund record) and refund the money from the Razorpay dashboard / UPI app.
4. Payments > GST reports: the order appears in the invoice-wise CSV.

## 5. Scheduled jobs
Vercel runs `/api/cron/expire-orders` and `/api/cron/payment-reminders` once a day (it also sends the low-stock message). If you use Razorpay, call `payment-reminders` and `expire-orders` every 10-15 minutes from an external scheduler with `Authorization: Bearer <CRON_SECRET>`.

## 6. Search and ads
- Google Search Console: add the site, submit `/sitemap.xml`.
- Google Merchant Center: Products > Feeds > scheduled fetch of `/feed/google`. Products without a real photo are left out; fix any warnings it shows.
- GA4: open the site, accept cookies, check Realtime for `view_item`, `add_to_cart`, `begin_checkout`, and `purchase` after a test order.

## 7. Phones
- Open the site on an Android phone: "Add to Home screen" works (manifest), airplane mode shows the offline page, the cart survives.
- Check the checkout form with the phone keyboard open, and the sticky buy bar on a product page.

## 8. Backups and safety
- Database backups on (provider daily snapshots) and one restore tried.
- `npm run typecheck && npm run lint && npm test` pass on the release commit; CI is green.
