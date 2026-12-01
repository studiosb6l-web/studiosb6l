# Music cart quotation — 1 December 2026

The existing Payhip/PayPal storefront remains the payment path. This change adds
server-side quotation, not a second payment path or entitlement authority.

## Source changes

- `POST /api/shop/quote` accepts track IDs, an explicit `tracks` or `six` offer
  and optional `B6L11`. No database writes or Stripe requests occur.
- Individual tracks cost EUR 2.99; the explicit six-track pack costs EUR 14.99.
  The pack accepts exactly six distinct track IDs. It is not automatically
  substituted into larger carts. Album prices are not defined.
- B6L11 applies 10% only to 11 or more distinct individual tracks. Rounded
  discount uses integer cents; eleven tracks are EUR 32.89 less EUR 3.29.
  Pack stacking, duplicate IDs, client amounts and unknown products are rejected.
- Catalog mirrors the existing storefront's 258 IDs/titles, with a regression
  that rejects drift. Update that snapshot when adding/removing store tracks.
- Public Stripe product/price identifiers reuse the existing account catalog.
  Their presence does not establish current price validity or activate a plan.
- Origins, STOP, preview isolation, content type and an actual streamed 8 KiB
  body limit are enforced. Quote responses are uncached and expose no file keys.

## Mandatory acceptance before charging

Persist a server-owned order and immutable selected items; validate the current
Stripe product/price and coupon via an authenticated server adapter. The coupon's
metadata is informational and does not enforce the minimum track count.
Create Checkout with an idempotency key and bind the resulting Session uniquely
to the stored order. Never let a browser supply a Price, amount or account ID.
Freeze and compare the amount, currency, selected items and discount at payment.
Verify signed webhooks and process completed/async payment success only when
paid. Persist event/order idempotency, refunds and disputes; gate file access on
the active paid purchase, never a success-page redirect. Enforce per-account
history and downloads without exposing R2 keys or permanent public URLs.

Verify invoicing, jurisdictional tax configuration, sandbox purchase/refund and
cross-account/replay tests, server credentials, private storage and recovery.
No live checkout, fiscal service, schema migration or Worker deployment is
activated by this change. `checkoutEnabled`, `deliveryEnabled` and
`taxCalculated` remain false. Do not remove BETA on this basis.

## Validation

413 platform tests passed locally; Wrangler dry-run succeeded, 312.87 KiB,
gzip 81.90 KiB. No real payment or additional paid service was used.
