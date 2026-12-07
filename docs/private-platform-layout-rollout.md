# Deploy the visual-only layout to Worker-hosted pages
This patch is not published by GitHub Pages. Validate independently on a Worker preview with no new storage, migrations, paid resources, account creation, email, payments or billing changes.

- First identify the actual live Worker version and its exact source, variables and bindings. Apply only the visual wrapper on that source; do not assume the website main branch is the production Worker.
- Preserve D1, current price, billing, registration, entitlements, R2 off, TLS origin, existing CSP script/connect/form directives and cookie/no-store headers. The only narrowly scoped CSP changes allow the single owner-controlled existing public theatre image and the exact fixed stylesheet hash when needed.
- Check authenticated Account, profiles/inbox/support and available studio tools in a preview with established safe fixtures; verify unauthenticated 401/403/checkout/API, no payment or email, and one existing public URL in each language where supported.
- Use the existing approved deployment target only with a known rollback version and current quota margins. Keep all existing settings and bindings; no migrations or new scopes to deploy a style change. Verify current live health and the same no-charge access checks after release.

Local unit and Chromium-iPad replay tests of current public Worker HTML at /conta/ and /ajuda/ passed with script directives unchanged. No live Worker changes, direct dashboard access or authenticated user gesture tests took place when making this patch.
