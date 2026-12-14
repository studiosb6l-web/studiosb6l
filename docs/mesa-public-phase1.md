# Mesa public landing · phase 1
The English default is https://www.studiosb6l.com/mesa-de-stems/. Localized pages are static and linked; entries in the sitemap are the canonical destinations, not tracking links. No account, private trial, upload, checkout, or confirmation route is listed or made public by these changes. The free preview button is disabled in all languages and has no handler or destination. Existing member links remain separate and unchanged in purpose.

## Approved campaign links
- WhatsApp: https://www.studiosb6l.com/mesa-de-stems/?utm_source=whatsapp&utm_medium=messaging&utm_campaign=mesa_teste_gratuito
- YouTube: https://www.studiosb6l.com/mesa-de-stems/?utm_source=youtube&utm_medium=video&utm_campaign=mesa_teste_gratuito
- TikTok: https://www.studiosb6l.com/mesa-de-stems/?utm_source=tiktok&utm_medium=social&utm_campaign=mesa_teste_gratuito
- Facebook: https://www.studiosb6l.com/mesa-de-stems/?utm_source=facebook&utm_medium=social&utm_campaign=mesa_teste_gratuito
- Instagram: https://www.studiosb6l.com/mesa-de-stems/?utm_source=instagram&utm_medium=social&utm_campaign=mesa_teste_gratuito
- Newsletter: https://www.studiosb6l.com/mesa-de-stems/?utm_source=newsletter&utm_medium=email&utm_campaign=mesa_teste_gratuito

Use the translated canonical path (e.g. /pt/mesa-de-stems/ or /zh/mesa-de-stems/) instead of the default path for local campaigns. A share preview uses a clean canonical URL even when the link has UTMs. While free access is closed, neither campaign copy nor links should promise it is already usable. No campaign posts or sends are part of this change.

## Measurements
- Phase 1: `mesa_home_card_click` with `entry_point: homepage`; `mesa_landing_view` with `entry_point: mesa_public` and an optional approved source/medium/campaign triple. Both use the existing optional-consent gate on the official origin only. Rejecting or withholding consent does not load GA4. Trial, signup, verification, processing and account pages are not tagged by this change.
- Phase 2 remaining integration: `mesa_trial_cta_click` on an enabled CTA with consent; `mesa_registration_confirmed` once after the server confirms the registration; `mesa_trial_completed` once after the server confirms actual completed processing and credit consumption. For account milestones, retain only the recognized campaign/source and recorded consent in the trial backend if needed for cross-device attribution; use once-only server transitions, not email-link opens or client refreshes. Do not send email, personal information, file name, audio, account/job IDs, verification codes, or raw URLs. When opt-out or consent is unknown, do not report events. Never add GA tags to confirmation routes or append tracking/identity parameters to confirmation links. Preview/replay is not a second completion. Verify with a private test property or intercepted payloads before enabling.

## Release verification
Check the official landing and every localized URL on the production domain after any future release. Verify the share JPEG parses in network previews without posting; check Google URL inspection and sitemap, and Baidu Search Resource Platform after ownership/eligibility and accessibility from mainland China are checked. The static Chinese landing has no external runtime dependency for its core content. The private test stays protected and noindexed. Access to the free trial remains gated on separate validation of production mail, processing, deletion, quotas, and pause controls.
