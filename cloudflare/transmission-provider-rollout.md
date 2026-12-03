# Transmission provider rollout — blocked pending authenticated verification

CI run 270 passed for commit bc44dd33fafe0a65aa2e80722dd8f525df12ff52.
Do not enable TRANSMISSIONS_ENABLED or deploy staged SQL until all gates pass.

- Identify the actual provider and verify free allowances, billing controls and all billable metrics in its authenticated dashboard.
- Implement trusted provider adapter for room creation, enforced 70-minute expiry, warning at 60 minutes, closure and cumulative usage snapshots with explicit covered room IDs.
- Never release reservations based only on local closure or an unverified snapshot.
- Verify 70% ceiling for every metric, 30% reserve, STOP, atomic admission, host and attendee limits, and fail-closed behavior.
- Wire authenticated API routes and customer portal, keeping operational metrics admin-only.
- Apply staged migrations only after backup, staging validation and rollback rehearsal.
- Run controlled end-to-end tests; do not enable paid plans or automatic overages.
- Publish only after all gates are evidenced. If any gate fails, keep transmissions disabled.

Provider integration and production deployment have not been performed.

## Weekly and monthly suspension

The existing limits remain 1 per ISO week and 4 per calendar month for PRO (attendance only); 2 per ISO week and 8 per calendar month for PRO BUSINESS / equivalent active ambassadors. Both periods use UTC. Check each separately, including when a month changes during an ISO week. Hosting and attending consume the same allowance. Count a room once per account at first participation; reconnect to the same room without increasing the count, restarting the timer or bypassing any existing rule. Read session counts within the reservation transaction and supply current used and reserved minutes. Never fall back to zero when storage is unavailable. Recalculate periods at each request instead of creating a suspension that needs manual clearance.

The staged policy is not a production room adapter. Before launch, require verified authorization to give lessons/training, provider-side forced expiry even if a tab stays open, and an independently verified provider-side no-overage control for every billed metric. If any remaining limit or provider signal is unavailable, do not issue room credentials. No feature flag or infrastructure changes are included here.
