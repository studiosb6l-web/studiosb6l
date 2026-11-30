# AMBASSADOR invitation generator

## Implemented in this change

- Private owner entry at `/administracao/convites/`, linked from the existing administrative portal; owner MFA is required in the API as well as the page.
- Issue, list and revoke APIs under `/api/ambassador/admin/`. The issuing actor is mapped from the trusted session `userId`, not browser data.
- Invites last seven days, are restricted to one verified email and may include any existing professional sectors. Only the SHA-256 digest is stored; the complete link is returned once.
- Generated links target the account Worker `/ambassador/#invite=…` route. The fragment is removed immediately from the address bar and kept only in memory. No automatic email is sent.
- Existing active, email-verified ordinary accounts can accept at `/api/ambassador/redeem`. Acceptance is atomic and does not set `paid_at` or create a payment. Revocation removes the associated grant.
- No referral/angariação link is presented as an exemption. Existing referral attribution remains a separate integration.
- Feature flag, STOP, isolated Preview, rate limiter, current account state, JSON size limits and a shared 100-mutation daily ceiling apply. This ceiling does not prove account-wide free quota availability.

## Production gates still pending

The feature stays off unless `AMBASSADOR_ENABLED=true` is explicitly configured. No deployment, migration or environment update is performed by this change.

Before enabling: inspect the current D1 schema and account-wide free quotas (70% ceiling and 30% reserve), preserve the Worker version and D1 recovery bookmark, then apply additive migrations `010_ambassador_sessions.sql` and `011_ambassador_write_budget.sql` and deploy the tested source. Verify anonymous rejection and access with the founder's own authenticated session. Do not send an invitation to a real recipient as a smoke test without an explicit recipient instruction.

New-account invitation registration is now covered end to end by SQLite-backed tests: validate the invitation email binding before sending, preserve the invitation in the official account Worker confirmation fragment across devices, verify the email, activate the grant without payment, and log in. Invalid, expired or revoked invitations send no registration email; revocation after email delivery never falls through to paid checkout. The invitation form is hidden without a private invitation. Confirm the real delivery and device flow before inviting someone without an active account. Professional plan consumers must also recognize active server-side grants before PRO BUSINESS benefits can be described as available. Video sessions and persistent transmission counters remain separate pending work.

Rollback: set `AMBASSADOR_ENABLED=false` and restore the previous Worker version if necessary. Leave additive tables and audit records intact; do not drop user data. Disable the flag before rollback if deploying a version without these routes. No billing or paid infrastructure is enabled here.

## Subsequent staged work (not deployed)

The email verification path now accepts an optional invitation and the account portal supports invitation registration. Validate the full new-account flow, including failed redemption recovery, revocation and cross-tab verification, before enabling. The earlier description above refers to the original generator change.

Transmission modules now include usage calculation, public status projection, authenticated status handler, reusable view and polling client, admission policy, lifecycle reconciliation, staged room/attendance/reservation/invitation schema and a staged quota trigger. These are not an integrated production service. The status handler still needs trusted membership and availability loaders and routing; the UI needs mounting and translations. Atomic admission, provider-side expiry, actual provider metrics and migration ordering remain required. Apply schema before quota guard in a reviewed migration, never directly from these staged files without validation.

Current approved session cap: 45 minutes; warning at 35 minutes. PRO monthly allowance 180 minutes, PRO BUSINESS and AMBASSADOR 360 minutes; preserve weekly and monthly session limits. Validate renewal period and host accounting before release. Never expose internal quota metrics or provider costs in customer responses.

Keep transmission and ambassador flags disabled until integration tests, account-wide quota review, provider hard-stop verification and rollback checkpoints pass. Referral attribution remains separate from invitation exemptions and must use verified payment events, not browser claims.

## Validation on current main integration

The main merge preserves HIVE private opportunities, finance administration, profile moderation and the published artist account CTA. Resolved conflicts in the Worker router and owner portal by retaining both routes and navigation entries. The platform suite passes 337 tests, including the complete invitation registration flow. Worker dry-run compiles. These checks are not evidence of production activation: the deployed recipient, invitation generator and invitation API still returned HTTP 404 during the audit. No live invitation or email was created.
