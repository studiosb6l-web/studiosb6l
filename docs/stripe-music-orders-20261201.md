# Stripe music Checkout and order reconciliation

This adds a test-only Checkout backend; it does not switch the storefront away
from Payhip/PayPal, activate subscriptions, enable file delivery or collect tax.

## Implemented

- `POST /api/shop/checkout`: authenticated customer account, trusted Origin,
  current account status, existing IP limiter and streamed 8 KiB request bound.
  Request: `{attempt: UUID, cart: {trackIds, offer, coupon}}`.
- Server quotation freezes the selected IDs, amount, currency and fingerprint
  in an account-owned order before calling Stripe. An attempt can be retried
  with the same cart, but never silently repurposed for another cart.
- Existing approved test Price/Product IDs and optional coupon are supplied by
  server configuration. Current provider prices and coupons are checked before
  creation; no new Stripe product, price or coupon is created by the backend.
- Checkout uses a stable order-specific idempotency key, fixed return URLs,
  a server-owned reference and cart fingerprint. The Session must be bound to
  the order before settlement. An expired session requires a fresh attempt.
- `POST /api/billing/stripe/music/webhook`: raw-body Stripe signature checking,
  timestamp tolerance, test-mode isolation, bounded bodies and transactional D1
  reconciliation. Both completed and asynchronous success events require a
  paid, complete Session matching the persisted Session, amount, currency,
  reference and fingerprint. Other integrations are ignored.
- Refunds (including partial refunds) and disputes conservatively block the
  whole order pending review. Risk blocks are monotonic, including when a
  refund arrives before a payment-success event. Winning a dispute does not
  silently restore access. Duplicate events do not duplicate orders or purchases.
- `GET /api/shop/orders`: current authenticated account only, at most 50 rows,
  using an account/mode/history index. Returns no Stripe payment identifiers,
  storage keys or permanent file URLs. Delivery explicitly remains unavailable.

## Rollout boundary

The new endpoints are disabled by default. The gateway rejects production keys;
it accepts only an injected `rk_test_` restricted key from the Worker secret
store. This deliberately does not implement a live-key toggle.

Before enabling, verify an existing isolated test Worker/database, recovery and
current quotas; review and apply `cloudflare/stripe-music-orders.sql` there.
Never set the isolation review flag against the production D1 database. The flag
is an operator attestation, not automatic proof of isolation. No schema change,
new Cloudflare resource or secret provisioning is included in this commit.

Required reviewed configuration:

- `STRIPE_MUSIC_TEST_ENABLED=true` and `STRIPE_MUSIC_TEST_DB_VERIFIED=true`.
- `STRIPE_MUSIC_TEST_KEY`: restricted test key in the provider secret store.
- `STRIPE_MUSIC_TEST_WEBHOOK_SECRET`: endpoint signing secret in that store.
- `STRIPE_MUSIC_TEST_CATALOG`: JSON with `track` and `six` objects containing
  existing test `price` and `product` IDs, plus `coupon` for B6L11.

Normal isolated previews remain stopped by the existing entry-point guard.
Use a separately verified test deployment rather than disabling that guard.

## Remaining acceptance

Confirm the founder's VAT/tax status before creating provider Checkout Sessions
or products. Do not equate Stripe account readiness with fiscal registration.
Run actual hosted Checkout payment, delayed settlement, refund and webhook
delivery against the isolated HTTP deployment. The local tests cover SQLite
transactions, signatures, replay/order handling and gateway request validation;
they do not establish provider-to-Worker acceptance.

Private audio mapping, licensed file availability, authorized downloads, fiscal
invoices, subscription lifecycle and production activation remain outstanding.
The order ledger does not grant PRO or alter VISITOR or admission accounts.
