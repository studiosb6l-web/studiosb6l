# Payhip + Stripe + PayPal rollout

Official contract: https://help.payhip.com/article/115-webhooks and https://help.payhip.com/article/303-set-up-recurring-payments

Keep Payhip and PayPal admission checkout. Enable Stripe for recurring memberships only after authenticated configuration and test verification. Do not create duplicate independent Stripe charges.

Payhip events: paid, refunded, subscription.created, subscription.deleted. The documented signature is SHA256 of the API key alone, not a signature binding the event body. Treat it as a secret bearer value, never log it. Subscription creation does not document a paid-through timestamp or payment transaction ID. Never grant membership solely from that event or matching email. Require independently verified provider subscription and paid invoice, configured product/price mapping, verified account ownership, admission payment, and idempotent reconciliation. Cancellation and refund handling must not permit stale events to restore access.

Before production: confirm actual Payhip product keys, Stripe price IDs, renewal amounts and intervals; verify authenticated account linking and webhook delivery; test paid renewal, duplicate events, cancellation, refund, failed payment, expiry and cross-account attempts. Keep PAID_SUBSCRIPTIONS_VERIFIED off until complete. Preserve ambassador-only exemption. No fixed charges or paid infrastructure activation. No deployment until quota and rollback checks pass.

## Approved EUR commercial amounts
The executable source of truth is `approved-plan-catalog.mjs`.

| Product | One-time | Monthly | Annual |
| --- | ---: | ---: | ---: |
| Professional admission | 2.99 EUR | — | — |
| PRO | — | 4.99 EUR | 49.90 EUR |
| PRO BUSINESS | — | 14.99 EUR | 149.90 EUR |

The 9.99 EUR / 99.90 EUR amounts are for the Intermediate plan, not PRO BUSINESS. The standard PRO BUSINESS checkout must not map a 179.88 EUR annual reactivation price or a sandbox price to the standard annual offer. Do not migrate existing customers automatically. Ambassadors require a verified founder invitation and remain exempt.

Price activation in Stripe is not site activation. Before enabling recurring billing, verify the site creates the correct authenticated subscription checkout in an isolated test environment; configure a signed live endpoint and independently retrieve the subscription and paid invoice before granting access. Never mark the verification flag true based solely on a product or price existing.
