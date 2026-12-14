# Private hosted Mesa mastering smoke test

This is an isolated QA specification, not a deployment runbook or production
replacement. The local Worker genuinely transforms audio, but it does not
perform source separation, implement a finished mastering service or supply
downloadable masters. Cloudflare CPU use has not been measured remotely.

- Processor: separate Worker named `studiosb6l-mesa-processador-ensaio`.
  Preserve **no public route, domain, workers.dev hostname, or preview URL**.
  See the example config; verify the dashboard has no routes or custom domains.
- Caller: the isolated Mesa gateway only, using a private service binding
  `STEMS_TRIAL_ENGINE`. Configure a dedicated high-entropy secret named
  `STEMS_TRIAL_ENGINE_KEY` on both QA Workers, never in the repo or browser.
  Never grant ordinary paid or anonymous users access to the private binding.
- Storage: apply `hosted-pilot.sql` only to a confirmed isolated QA D1 and bind as
  `QA_DB`. Do not enable R2 or bind the production database. No original audio is
  stored. The transformed mono preview is readable only by the owning UUID
  from the verified gateway session. Playback expires after 24 hours; expired
  rows are purged in bounded batches on subsequent successful uploads. Before
  ending an isolated test, purge any remaining QA previews as a separate task;
  D1 snapshot/backup retention follows Cloudflare's own policy.
- Mode: set `STEMS_TRIAL_HOSTED_SHORT_PILOT=true` on QA gateway ONLY. The gateway
  advertises the 2-second / 64,044-byte / PCM16 mono 16 kHz limit and rejects an
  upload before spending credit. Short QA mode prohibits anonymous homepage
  availability. User-visible UI must show the exact short limits and identify
  this as a mastering preview, not stem separation.
- Input and processing: one canonical WAV (PCM16 mono, 16 kHz, maximum two
  seconds). The Worker performs sample-peak normalization, at most +6 dB gain,
  with peak attenuation to below −1 dBFS when necessary, returning the same
  low-resolution WAV profile. No true-peak or loudness certification.
- Before enabling: use generated non-user audio. Verify separate gateway
  origin and access protection without pointing the QA browser/API at
  production, confirm Cloudflare CPU logs and quotas using the actual
  two-second cap, verify private processor inaccessible by URL/preview route,
  check billing configuration remains unchanged, and test that failure
  preserves credit and safe preview replays. Turn `MESA_QA_PROCESSOR_ENABLED`
  and trial routing off if any check fails.

Local test: `node --test tests/stems-hosted-pilot.test.mjs`, which uses
`node:sqlite` and the real DSP/Worker/gateway handlers with an isolated D1
adapter. This is not a Cloudflare latency, quota, address or routing proof.

Cloudflare references: [Worker limits](https://developers.cloudflare.com/workers/platform/limits/),
[D1 limits](https://developers.cloudflare.com/d1/platform/limits/),
[Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/),
and [public workers.dev / preview distinction](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/).

## Access and Cloudflare preflight

The existing non-production Mesa worker has a separate QA D1 binding and no active Internet route. Cloudflare Access is not yet configured; its Free onboarding asks for billing details. Do not start a subscription, provide a card, enable a public route, alter the main site, change production email/DNS, or bind production D1.

The optional hosted-pilot gate is a separate application-level alternative for the exact QA hostname. It is fail-closed until a high-entropy invite digest, distinct signing key, short expiry and limiter are set. The invite is sent as a same-origin POST body, never as a query string. A valid invitation sets a signed Secure/HttpOnly/SameSite=Strict cookie. The gate does not replace the ordinary app login and account ownership checks; do not attach it to the live Worker. Do not log either secret or send an unlock link until a remote anonymous/authorized smoke comparison passes. The processor Worker must stay service-bound only.

Do not deploy the regular gateway bundle unchanged: its current account and confirmation origins are the production host. A true isolated deployment needs an explicit fixed QA-origin account/confirmation configuration and a verified mail sender restricted to an approved test recipient. No recipients are currently verified in this Cloudflare account's free email routing. Do not use a production sender secret as a workaround.

For the phone smoke only, this processor supports mono PCM WAV, 16-bit, 16 kHz, up to 2 seconds. It normalizes sample peaks, stores only a 24-hour limited preview, and does not separate stems or produce a final downloadable master. The broader planned 5-minute/50 MB workflow is not verified on the Free Worker. Show only PRO Business plan information in the modal; the one-off is removed and checkout must remain disabled.

## Standalone gateway package

`hosted-pilot-gateway.mjs` now composes the invitation gate, the isolated
verification adapter, and the short-preview engine. It has no production
dispatch path, uses separate binding names, and never opens a checkout route.
The email link uses the fixed QA origin; a browser without the invite cookie
receives only a locked prompt, with the verification fragment preserved on
reload. The test adapter accepts a single configured destination. Keep the
example deployment URLs and activation flags off until the separate database,
processor service binding, approved sending domain and verified tester inbox
are all confirmed. Do not copy production mail or database bindings.
