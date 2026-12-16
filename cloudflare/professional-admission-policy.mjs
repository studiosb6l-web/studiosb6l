// The switch controls only new grants. Keeping the switch off must never
// invalidate an account that already received an entry waiver.
export function professionalAdmissionWaiverOpen(env) {
 return env?.PROFESSIONAL_ADMISSION_FEE_SUSPENDED==='true' &&
  env?.REGISTRATION_ENABLED==='true' && Boolean(env.DB) &&
  env.STOP_SERVICE!=='true';
}

// Requires the caller's existing account/onboarding aliases. This is eligibility
// to progress to separately billed services, never proof of a subscription.
export const professionalAdmissionEvidenceSQL = `(
 (o.paid_at IS NOT NULL AND EXISTS(
   SELECT 1 FROM payhip_admission_payments p
   WHERE p.account_id=a.id AND p.revoked_at IS NULL
 ))
 OR
 (o.paid_at IS NULL AND o.activated_at IS NOT NULL AND EXISTS(
   SELECT 1 FROM professional_admission_waivers w
   WHERE w.account_id=a.id AND w.granted_at>=o.email_verified_at
     AND w.granted_at<=o.activated_at
 ) AND NOT EXISTS(
   SELECT 1 FROM payhip_admission_payments p WHERE p.account_id=a.id
 ))
)`;
