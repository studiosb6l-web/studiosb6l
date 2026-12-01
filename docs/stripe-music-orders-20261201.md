# Managed Payments music Checkout and order reconciliation

This adds a test-only Managed Payments Checkout backend. It does not switch the
storefront away from Payhip/PayPal, activate subscriptions or enable file delivery.
Fiscal invoices and indirect tax handling belong to Managed Payments for eligible
sales; a local test does not establish that the account or products are eligible.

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
  Prices must explicitly include tax, preserving the approved EUR totals, and
  each product must match its operator-approved tax code in the server catalog.
- Checkout uses a stable order-specific idempotency key, fixed return URLs,
  a server-owned reference and cart fingerprint. The Session must be bound to
  the order before settlement. An expired session requires a fresh attempt.
  Creation explicitly requests `managed_payments.enabled=true`; creation, reuse,
  binding and settlement reject Sessions without provider confirmation. There
  is no automatic fallback to ordinary Stripe Payments.
- Incompatible `automatic_tax`, `adaptive_pricing`, `invoice_creation` and manual
  payment-method parameters are omitted. Managed Payments owns those choices.
  Adaptive Pricing may present a local currency to the customer; reconciliation
  uses the original integration EUR amount/currency, not `presentment_details`.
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
- `STRIPE_MANAGED_PAYMENTS_VERIFIED=true` only after account activation and
  product eligibility have been verified for this environment. This attestation
  alone is insufficient: each returned Session must confirm Managed Payments.
- `STRIPE_MUSIC_TEST_KEY`: restricted test key in the provider secret store.
- `STRIPE_MUSIC_TEST_WEBHOOK_SECRET`: endpoint signing secret in that store.
- `STRIPE_MUSIC_TEST_CATALOG`: JSON with `track` and `six` objects containing
  existing test `price`, `product` and approved `taxCode` IDs, plus `coupon` for B6L11.

Normal isolated previews remain stopped by the existing entry-point guard.
Use a separately verified test deployment rather than disabling that guard.

## Remaining acceptance

The founder confirmed charging VAT on 1 December 2026 and reaffirmed the prior
Managed Payments choice. Do not infer direct-seller Stripe Tax registrations from
that answer or add registrations automatically. Read-only inspection found Tax
Settings active in live/test mode and no direct Tax registrations in either; this
does not determine Managed Payments activation or the founder's fiscal status.
The account API does not expose a Managed Payments readiness field. Verify the
Managed Payments Dashboard and supported product tax codes before rollout.
Run actual hosted Checkout payment, delayed settlement, refund and webhook
delivery against the isolated HTTP deployment. The local tests cover SQLite
transactions, signatures, replay/order handling and gateway request validation;
they do not establish provider-to-Worker acceptance.

Private audio mapping, licensed file availability, authorized downloads, fiscal
invoices, subscription lifecycle and production activation remain outstanding.
The order ledger does not grant PRO or alter VISITOR or admission accounts.

## Primary integration references

- https://docs.stripe.com/payments/managed-payments/update-checkout
- https://docs.stripe.com/payments/managed-payments/eligibility
- https://docs.stripe.com/payments/currencies/localize-prices/adaptive-pricing?payment-ui=stripe-hosted

Cloudflare metadata inspection (run 46710207599) found the existing
`studiosb6l-artists-preview-db`; no separate test Worker was listed. R2 inventory
still returned HTTP 403. No restricted Stripe test key or music webhook signing
secret was present on the inspected production Worker. Reuse verified isolated
resources; do not attach test checkout to production D1. No configuration was
changed by that metadata inspection.
