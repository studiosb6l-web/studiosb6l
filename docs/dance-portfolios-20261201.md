# Professional profiles and three-video portfolios

All 21 supported professional sectors with an authenticated professional account can manage up to three authorized YouTube videos from their existing profile editor. VISITOR cannot edit professional profiles. No PRO entitlement is required by this feature and existing prices are unchanged. Videos are canonical IDs in the existing professional profile JSON, using the established validator; no new database or storage service is introduced.

This adds embedded videos, not file uploads. Rights declaration is mandatory. A published consented profile is required for public viewing. Playback stays inside the profile and no YouTube iframe/network connection is created until the viewer presses Play. The server rejects a fourth video, duplicates, arbitrary URLs, missing rights and video lists without rights consent. Removing a video or withdrawing publication updates the existing published snapshot through the current revision and moderation controls.

The public registration now exposes all 21 professional categories and preserves the chosen area through the existing account journey. The feedback link moves to /feedback/; /beta.html remains a compatibility page with the new canonical URL. The public BETA brand had already been removed by merged PR #57. These labels do not establish that all commercial systems are operational.

Validation: 407 local platform tests passed, including SQLite publication/removal/consent checks and browser-script tests proving no iframe is created before playback. Worker dry-run and git diff --check passed. Real authenticated production creation and playback remain acceptance steps; no user credentials or identity are fabricated. No new account, email, payment, storage bucket or paid resource is created.

Raw MP3/video uploads remain blocked by missing TRACKS binding and denied R2 metadata access recorded in PR #55. Recurring subscriptions and transmissions remain outside this release.

The same portfolio is available for musicians, bands, audio/mastering engineers, teachers, students, schools/conservatories, dancers/choreographers, actors, directors, conductors, orchestras/choirs, promoters, venues and companies. MP3 entitlements remain a separate capability; this release does not reduce their limits.

The homepage Artists & Professionals area contains internal music, theatre/cinema, dance, audio and education entries. /theatre-cinema/ gives actors, directors, theatres and production companies their own landing page while retaining the same account/profile system. Acting, directing, dance and choreography are supported service identifiers for supply/demand matching; advanced matching recognizes performance mediums and dance styles. The private opportunities selector already accepts every supported sector and consented services. This does not prove that automatic international source collection or delivery is running for every sector.

Stale homepage VISITOR preparation notices were corrected to point to the existing free account journey. Paid checkout validation and direct-upload notices remain accurate; no commercial system is declared fully operational by changing text.

Registration regression: changing professional category after entering through an actor link now submits the selected category instead of retaining the original URL category. Offline browser-script regression passed.

## Published result — 1 December 2026

PR #104 merged as 4083fb5757abb78d4a3b33d77576d17e7d71d936 after API, HIVE, dependency review and extended CodeQL passed for 00736908fa37c4e75dd4261f13858b001ea3e5c5. Cloudflare code-only publication 46640876792 completed successfully and production smoke checks passed; rollback was not needed. Worker version b346454f-52e0-41d0-8fc0-72a7eee5778d. Existing feature flags and settings were preserved; no migration or paid resource was created. D1 recovery and prior Worker version evidence were saved before deployment.

Actual preflight at 11:54:32 UTC: database 503,808 bytes; 111 Worker requests, 3,420 D1 rows read and 152 rows written. These are point-in-time account-wide measurements, not future usage guarantees. GitHub Pages build/deployment 46640874329 also succeeded.

Browser checks confirmed /theatre-cinema/ and its actor registration link, all professional categories in the public selector with Ator / Atriz selected, and the VISITOR account entry on the homepage. No production account was fabricated and authenticated portfolio creation/playback still needs a real account acceptance test.

Live review showed the old artist highlight cards are hidden by the current navigation renderer. The visible homepage renderer is therefore updated too: its first tile becomes Artists & Professionals, links to the professional areas, and includes Theatre & Cinema in its service navigation and search.
