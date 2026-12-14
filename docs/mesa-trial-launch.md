# Mesa trial launch handoff — do not publish before verified hosted acceptance

Public landing and canonical for all share links:
https://www.studiosb6l.com/mesa-de-stems/

Keep the private trial, account, verification and audio URLs non-indexable. Never use them in a sharing card, a campaign or a sitemap. Do not copy launch copy into the landing until an eligible account can actually complete the no-card trial remotely. Do not imply free stems/export if the first rollout only masters and previews.

## Launch title, description and card

| Field | Portuguese | English |
| --- | --- | --- |
| Title | Experimenta grátis a Mesa de Stems e Masterização | Try the Stems & Master Desk for Free |
| Description | Carrega um WAV, ouve a pré-escuta da tua faixa e decide depois. Um teste gratuito por conta, sem cartão. Exportações finais à parte. | Upload a WAV, listen to the preview of your own track and decide later. One free trial per account, no card required. Final exports are separate. |
| Image alt | Demonstração da Mesa STUDIOSB6L com comparação entre mistura, voz e instrumental | STUDIOSB6L Desk demo showing a mix, vocal and instrumental comparison |

Use only the language of the server-rendered share page in its card. The default landing is English; a client URL parameter alone does not localize a social card. Set the page title plus meta description, og:type=website, og:site_name=STUDIOSB6L, og:url equal to the canonical (never UTM or a private link), og:title, og:description, og:image and dimensions/type/alt; add twitter:card=summary_large_image, twitter:title, twitter:description and twitter:image/alt. Verify the image is reachable by crawlers: https://www.studiosb6l.com/assets/studio-previews/mesa-poster.webp (1280×720 WebP). If a target network does not render this format, package a public social-card image and update URL, dimensions and type together. Test each network card without posting.

## Link convention

Use the helper in assets/mesa-launch-attribution.mjs. Sources: whatsapp, youtube, tiktok, facebook, instagram. Medium: messaging for WhatsApp, video for YouTube, social for the rest. Campaign: mesa_teste_gratuito. Keep original share destinations on the official domain.

- WhatsApp: https://www.studiosb6l.com/mesa-de-stems/?utm_source=whatsapp&utm_medium=messaging&utm_campaign=mesa_teste_gratuito
- YouTube: https://www.studiosb6l.com/mesa-de-stems/?utm_source=youtube&utm_medium=video&utm_campaign=mesa_teste_gratuito
- TikTok: https://www.studiosb6l.com/mesa-de-stems/?utm_source=tiktok&utm_medium=social&utm_campaign=mesa_teste_gratuito

## Measurement contract

The helper deliberately has **no calls to analytics or storage** while this is a draft. At launch connect under the existing optional-consent policy. With opt-in, retain only the recognized campaign/source for the trial; for an email on another device the allowlisted attribution has to be bound to the signup on the server, not recovered from fingerprinting or a cookie that is absent there. Do not put attribution in the confirmation token, do not export an account/operation ID to analytics, and do not send full URLs or audio metadata.

- mesa_landing_view: an opted-in arrival on the public landing, counted as a page view/event, not a unique person.
- mesa_trial_cta_click: an opted-in click to start the free signup flow, not a processed track.
- mesa_trial_completed: only after Worker-confirmed processing and one-time credit consumption. Emit once per completed trial in aggregate, not on request start, retry, preview playback or refresh. Keep opt-outs/unattributed separate; do not infer missing users or attribute sales from test events.

Before launch test one arrival and one successful processing under each consent decision; refresh and replay must not increment completion. The test verifies no outbound calls before consent and no personal data in event payloads. Do not install a new tracker or send events from the private hosted trial or payment sandbox.
