# Owner controlled recovery and trusted browser
This staged change is off unless OWNER_DEVICE_ACCESS=true. The public route
cannot issue grants. Keep it off until an authorized operator confirms the
existing owner through the Cloudflare control plane and the verified official
mailbox, without requesting passwords/codes by chat. There are no new paid
resources. The other login method remains available from the same panel.
 
Recovery requires an operator-issued high-entropy single-use grant for the
existing enrolled owner; only a hash and a maximum 15-minute window are stored.
Do not distribute via chat, logs, query strings, analytics, a public URL card
or forwarded mail. The owner opens the private link in their own usual browser,
enters their phone (with country code) and chooses a new password. Do not copy
credentials to or register the assistant browser as a trusted browser.
 
Test in an isolated database before any account activation. At completion,
the password changes and prior owner sessions end; login via the existing app
factor is still possible with the new password. Phone + password requires the
device cookie established during grant redemption. No SMS or authenticator app
is used for the trusted-device method. A new browser, cleared site data, or
30-day expiry requires a verified enrollment again or the existing method.
Public, finance, customer, support and studio authorization rules are unchanged.
 
Production checklist: preserve current Worker version and database recovery
bookmark; apply the additive table migration only to the verified database;
activate only after confirming the grant delivery route and account identity;
test auth on the owner's phone, and do not open Som 2030 to customers before the
existing admin export checks. For rollback, disable OWNER_DEVICE_ACCESS. If
revoking trusted-browser access, remove that device's registration and revoke
the owner's active sessions; do not restore an older whole database.
