# Som 2030 private rollout
The public listening demonstration is independent. This change only prepares private
audio processing. It creates no storage, service, binding, route, database schema,
payment, paid quota or server-side audio job. Do not copy production credentials into CI.

- Before any deployment, verify the current active production version and its account
  limits via authorized Cloudflare access. Record the version ID for rollback. Deploy
  only the reviewed Som 2030 delta against that version. Do not use a previous payment
  workflow or replace unrelated production configuration by deploying main.
- Start with `SOM2030_PRIVATE_PILOT = "owner"` on the existing browser-mode Worker. Only an enrolled owner with a current MFA session can see or export Som 2030. Confirm ordinary plans still see the same existing tools without Som 2030; the isolated branch preview remains closed.
- Validate a free isolated preview with an existing test Pro Business account and
  an enrolled MFA owner. Include a physical Android test with a full-length track.
  Verify that visitors, an ineligible plan and active ambassadors stay blocked;
  RAIO-X users can preview, LABEL can hand off locally, and Mesa exports WAV.
  Verify no extra debit on export, denial after revocation, stable source length,
  and that a flagged tone must be resolved or the original kept. Inspect one WAV.
- Only after checks, move `SOM2030_PRIVATE_PILOT` from `owner` to `true` for eligible plans. Validate
  entry and billing/quotas again. To roll back, remove the flag; use the previous
  Worker version if a regression remains. No customer files are uploaded by this mode.

Som Cinematic is not implemented. The RAIO-X comparison is Original / Som 2030 only.
