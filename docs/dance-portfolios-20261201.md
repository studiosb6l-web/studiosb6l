# Dance profiles and three-video portfolio

Dancers, choreographers and dance schools/conservatories with an authenticated professional account can manage up to three authorized YouTube videos from their existing profile editor. VISITOR cannot edit professional profiles. No PRO entitlement is required by this feature and existing prices are unchanged. Videos are canonical IDs in the existing professional profile JSON, using the established validator; no new database or storage service is introduced.

This adds embedded videos, not file uploads. Rights declaration is mandatory. A published consented profile is required for public viewing. Playback stays inside the profile and no YouTube iframe/network connection is created until the viewer presses Play. The server rejects a fourth video, duplicates, arbitrary URLs, missing rights and video lists on unrelated profile kinds. Removing a video or withdrawing publication updates the existing published snapshot through the current revision and moderation controls.

The public registration now exposes dance categories and preserves the chosen area through the existing account journey. The feedback link moves to /feedback/; /beta.html remains a compatibility page with the new canonical URL. The public BETA brand had already been removed by merged PR #57. These labels do not establish that all commercial systems are operational.

Validation: 404 local platform tests passed, including SQLite publication/removal/consent checks and browser-script tests proving no iframe is created before playback. Worker dry-run and git diff --check passed. Real authenticated production creation and playback remain acceptance steps; no user credentials or identity are fabricated. No new account, email, payment, storage bucket or paid resource is created.

Raw MP3/video uploads remain blocked by missing TRACKS binding and denied R2 metadata access recorded in PR #55. Recurring subscriptions and transmissions remain outside this release.
