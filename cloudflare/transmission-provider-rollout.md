# Transmission provider rollout — blocked pending authenticated verification

CI run 270 passed for commit bc44dd33fafe0a65aa2e80722dd8f525df12ff52.
Do not enable TRANSMISSIONS_ENABLED or deploy staged SQL until all gates pass. An upgrade from the monthly intermediate plan to monthly PRO BUSINESS increases the recurring price from EUR 9.99 to EUR 14.99. Before changing the plan, show the payment-provider-verified amount due for the remaining billing period and the next recurring price. Keep the existing entitlement if payment is pending or fails; grant video access only after verified paid PRO BUSINESS entitlement and an individual room invitation. No live upgrade checkout is enabled by this change.

- Identify the actual provider and verify free allowances, billing controls and all billable metrics in its authenticated dashboard.
- Implement trusted provider adapter for room creation, enforced 35-minute expiry, warning at 30 minutes, closure and cumulative usage snapshots with explicit covered room IDs.
- Never release reservations based only on local closure or an unverified snapshot.
- Verify 70% ceiling for every metric, 30% reserve, STOP, atomic admission, host and attendee limits, and fail-closed behavior.
- Wire authenticated API routes and customer portal, keeping operational metrics admin-only.
- Apply staged migrations only after backup, staging validation and rollback rehearsal.
- Run controlled end-to-end tests; do not enable paid plans or automatic overages.
- Publish only after all gates are evidenced. If any gate fails, keep transmissions disabled.

Provider integration and production deployment have not been performed.

## Weekly and monthly suspension

Only accounts with verified, active paid PRO BUSINESS may attend or host. The limit is 2 per ISO week, 4 per calendar month, and 35 minutes per room. An ambassador grant on its own does not qualify for video. The separate trainer approval and room-specific invite still apply. Both periods use UTC. Check each separately, including when a month changes during an ISO week. Hosting and attending consume the same allowance. Count a room once per account at first participation; reconnect to the same room without increasing the count, restarting the timer or bypassing any existing rule. Read session counts within the reservation transaction and supply current used and reserved minutes. Never fall back to zero when storage is unavailable. Recalculate periods at each request instead of creating a suspension that needs manual clearance.

The staged policy is not a production room adapter. Before launch, require verified authorization to give lessons/training, provider-side forced expiry even if a tab stays open, and an independently verified provider-side no-overage control for every billed metric. If any remaining limit or provider signal is unavailable, do not issue room credentials. No feature flag or infrastructure changes are included here.

## Who can open a room

Require a private, founder-approved teacher or trainer grant bound to the exact host account, plus the existing eligible host plan and a lesson/training purpose. The production adapter must manage and read this grant server-side, record approval/revocation, and disable hosting if it cannot verify the grant. A category label, an editable “Ensino / Formação” field, professional uploads, or ambassador status by themselves do not authorize a room. A musician, dancer or audio engineer who also teaches may host only through separate approval as a teacher/trainer. Institutional accounts do not inherit host access for staff. Attendees still require a room-specific internal invitation linked to their signed-in profile and eligible membership; no public guest URLs.

An attendee (including any paying plan) has no authority to authorize other accounts. The owning approved trainer alone may write an internal invitation for an eligible account, with the authenticated actor and the room owner verified in the same transaction. Actual admission must match the stored invitation against both the signed-in account and room, and reject it when revoked. The staged functions do not generate or accept guest links. Production routes and their transaction adapter still need wiring and verification.

## Provider screening

- [LiveKit Build quotas](https://docs.livekit.io/deploy/admin/quotas-and-limits/) document rejection instead of overage billing on the free Build plan. [Token expiry](https://docs.livekit.io/frontends/reference/tokens-grants/) does not disconnect active calls. [DeleteRoom](https://docs.livekit.io/reference/other/roomservice-api/) disconnects active participants when the request succeeds; this is not proof of an enforced deadline if the scheduler or API is unavailable. Do not select it for production without an independently verified hard cutoff.
- [Daily Video pricing](https://www.daily.co/pricing/video-sdk/) states that there is no hard cap on the included minutes. Do not use that metered setup for this rollout. [Cloudflare RealtimeKit pricing](https://developers.cloudflare.com/realtime/realtimekit/platform/pricing/) also lists metered video costs; do not activate it in the absence of a hard no-overage control for this account.
- The staged validation rejects both hosting and joining if trusted evidence of the provider's forced media cutoff or no-overage protection is missing, false or expires before the room. Booleans in an HTTP request or manually set flags are not evidence. Use an account-specific, provider-confirmed configuration, reserve all metrics, and verify exact expiry plus denial on reconnect in an isolated call. No live provider selected or activated by this change.
