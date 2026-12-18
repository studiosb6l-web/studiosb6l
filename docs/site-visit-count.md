# Public page-opening snapshot: proposed activation checklist

The starting figure (11,297,355) is **an owner-supplied reference**, not measured historical traffic. The increment, once active, counts **Google Analytics page views after consent on the canonical, currently instrumented pages**, not distinct people, all site openings, robot use, or clicks. Analytics intentionally covers only the ten existing allowlisted URLs in `assets/analytics-consent.js`. This proposal does not expand collection, create an identifier, use D1, or call a Worker from the browser. If acting on the requirement to count **all** public page openings, GA4 as currently implemented is not sufficient and should not be presented as such.

## When and how to run

1. Verify authorised read-only access to the existing property and confirm its reporting timezone. The private Worker already reads this property using its own secret; nothing here extracts that secret or assumes it is available to a runner. Supply separate narrowly scoped read access through an approved existing connection or a secure CI secret. Do **not** paste or commit credentials.
2. Record one fixed activation date, on a full calendar-day boundary in that timezone. Do not include earlier measurements or advance the start date on subsequent runs. Wait until the chosen through-date is at least three calendar dates earlier than today in the reporting timezone, so two full days have elapsed after the reported interval.
3. Run at most once daily with a previous, verified copy if one already exists. The script writes aggregate JSON to stdout if validated and exits nonzero otherwise; capture it to a staging file rather than truncating the live file:

   ```sh
   node scripts/site-visit-count.mjs ACTIVATE_DATE THROUGH_DATE TIMEZONE /path/to/last-verified.json > /tmp/staged-visit-count.json
   ```

   On first run, omit the last argument. Configure either `SITE_VISITS_GA4_ACCESS_TOKEN` (short-lived, Analytics readonly) or `SITE_VISITS_GA4_SERVICE_ACCOUNT` (credentials for a service account with read access to the existing property) outside the repository. Never print the auth environment. The command does not send site telemetry or publish content.
4. Only after a successful authenticated report, move the verified snapshot to `/assets/site-visit-count.json` in the static publishing source. Validate the public (deployed) JSON and ensure the interface shows dates and qualified source; first-failure fallback must say there is a reference value only. Use a cached static CDN route. If the request fails or data is malformed, sampled, thresholded, truncated, stale in the reporting window, or lower than the prior snapshot, keep the last verified snapshot and investigate. Do not count the test itself or simulate a production increment.
5. Verify independently how the selected static host deploys updates. A branch-based GitHub Pages build will *not* start from an Actions push using the built-in `GITHUB_TOKEN`; use the existing approved deployment path, not a guessed deployment token or a new public service. No cron, public alert, or production publication is enabled by this patch.

Official references: [GA4 response metadata](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/ResponseMetaData), [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
