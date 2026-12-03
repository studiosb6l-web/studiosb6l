# Pilot: preparing an application without sending it

* PRO: unchanged self-service. For the pilot, an existing verified Intermediate entitlement or verified PRO BUSINESS allows drafting.
* Starts in the signed-in opportunities area. Only active and moderated direct requests that accept replies qualify. This pilot does not contact a third party or collect fields from another site.
* The review page shows the exact opportunity, name of the organizer and deadline. It opens with a small subset of the applicant's own profile and editable fields. Edits are not written into the profile or sent. No retention is added during the review-only pilot.
* Flag `APPLICATION_DRAFTS_ENABLED` defaults off and must only be enabled after checking role and billing flags, quota, and the synthetic test account. Existing billing controls are unchanged.
* Before adding “Autorizar e enviar”: use an explicitly approved destination; bind recorded user authorization to the final field values, organizer and opportunity; invalidate it if any of them change or the opportunity expires. Deduplicate attempts and show “Enviada” only with a real receipt. No form scraping or third-party login workaround. Alerting, tracking and reminders are separate follow-on work, not claimed active in this pilot.

Works across all professional categories already in the profile schema, including acting, dance, audio, bands, music, education and conducting (orchestras, choirs and wind bands). Profile categories reuse their own fields. Country and city are editable worldwide; availability still depends on verified opportunities, not a promise of coverage in every country.
