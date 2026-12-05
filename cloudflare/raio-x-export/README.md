# Raio-X local export: private prototype and release contract

Status: no live route, checkout change, paid offer, upload, R2 or deployment. The local UI test page is an owner-only engineering fixture, not the live feature. Its plan selector tests the format rules; it is not user authorization.

Entitlement (server side):
- Intermédio paid and active: MP3 only, 10 per verified monthly quota period.
- PRO BUSINESS paid and active: WAV only, 10 per verified monthly quota period. Not MP3.
- No ambassador, including one with a paid subscription, may use export while their ambassador status is active. Unknown status fails closed. No ambassador bonus or exemption. The public Raio-X catalogue is unaffected.
- Resolve authorised plan identity and the paid-through monthly quota window from verified membership and a server clock. Do not equate student labels to Intermédio without reconciling actual Stripe IDs and the owner's rule. Annual subscriptions must produce non-overlapping monthly quota windows tied to the paid period; do not treat an annual billing interval as one quota window or invent a plan fallback.
- Server records only account, period boundaries and used slots. Validate before allowance; use an atomic increment and fail closed at ten, insufficient verified free capacity, storage error, invalid membership or unavailable processor. Use an ephemeral signed receipt for retrying the same export while the tab is open; plan checks and quotas must not rely on the client selector. No audio, video, names, hashes of media or playback metrics sent to the server.
- A browser tool is not DRM; protect the authenticated STUDIOSB6L entitlement and slot issuance, not offline copies of generic code. No bypass to paid rendering or cloud upload.
- Require explicit release validation of consent/privacy language, plan mapping, storage caps and rate limits. Keep the fixture private during technical review; do not commit a public sandbox page to GitHub Pages.

Renderer:
- Opens local file only; inspect container header and decoded PCM, reject wrong format, no truncation.
- Renders all 11 views on a 1280x720 canvas, captures local audio and video in one stream. Audio clock drives charts. Export stops on tab background to prevent video drift. The fixture uses a real-time encode; do not promise a short wait or universal device support.
- Browser codec negotiates MP4 if it supports the requested encoder; desktop Chromium used WebM VP9/Opus in this fixture. Verify playback and compatible container on actual Android before release; label the downloadable format.
- Peak preview uses cubic interpolation and states this is an estimate, not the 4x high-quality master algorithm used by the public catalogue. Resolve the production measurement algorithm and performance tests before claiming lab accuracy.
- Test invalid mime/content and wrong formats, genuine paid grants, cancel/retry/expiry, ten concurrent slots, quota reset, actual mobile long export, duration and A/V drift, audio channel preservation, tab closure and privacy/no outbound calls. Block production checkout until verified entitlement is deployed, no paid resource provisioned.

## Shared PRO Business limit (draft)
A WAV analysis and a finalized Studio recording consume the same monthly pool of ten. Individual takes and individual downloads are not quota actions. Intermédio remains MP3-only with no Studio access. Active ambassadors remain ineligible. Neither the shared module nor the subscriber-facing notices are wired to production. No schema, deployment, charging, storage or account changes.

## Retry-safe shared reservation (follow-up draft)

The new receipt helper is not wired or migrated. Once both staging routes are ready, reserve one opaque UUID v4 per local analysis or finalized recording. Retrying across a network failure must reuse that exact UUID; re-validate paid access and exclusions every time. WAV/video descargas and retakes do not reserve additional slots, so they must not call this helper. The helper shares the existing account/month limit, rejects reuse with a different action, format or quota window, and never accepts file names, fingerprints, audio or video. It cannot police a locally modified client or guarantee DRM. Before live rollout, install the reviewed schema in isolation, check actual D1 batch behavior, and set a bounded cleanup policy for expired receipts and quota rows; do not treat an expired receipt as a fresh operation.
