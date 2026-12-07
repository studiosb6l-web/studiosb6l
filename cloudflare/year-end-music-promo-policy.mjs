// Pure policy for the staged promotion. This module is not a webhook, a
// registration endpoint, or a switch that enables it in production.
// Callers must pass server-verified records and settled financial amounts.
export const PROMOTION_END = Date.parse('2027-01-01T00:00:00+01:00');
export const ADMISSION_FEE_CENTS = 299;
const paidRoles = new Set(['artist','producer','promoter','venue','company','student']);
const money = x => Number.isSafeInteger(x)&&x>=0;
const buyerKey = x => typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
function configured(terms) {
  return terms?.merchantVerificationComplete === true &&
    Number.isSafeInteger(terms.startAt) && terms.startAt < PROMOTION_END &&
    money(terms.extraCostCents) &&
    money(terms.minimumSaleCents) && terms.minimumSaleCents >= ADMISSION_FEE_CENTS &&
    Number.isSafeInteger(terms.minimumContributionCents) && terms.minimumContributionCents > 0;
}
export function storefrontPromotionVisible(terms, now=Date.now()) {
  return configured(terms) && now>=terms.startAt && now<PROMOTION_END;
}
// Eligibility is based on purchase time, not the client clock or when the
// buyer returns to claim. Expiring the banner doesn't erase earlier eligibility.
export function assessMusicAdmissionWaiver({terms,order,account,now=Date.now()}={}) {
  if (!configured(terms) || !order || !account ||
      order.provider !== 'payhip' || order.merchantVerified !== true ||
      order.currency !== 'EUR' || order.status !== 'settled' ||
      order.refundedCents !== 0 || order.disputed !== false ||
      !Number.isSafeInteger(order.purchasedAt)||order.purchasedAt<terms.startAt||
      order.purchasedAt>=PROMOTION_END||order.purchasedAt>now ||
      !money(order.totalMusicCents)||order.totalMusicCents<terms.minimumSaleCents ||
      !money(order.netMusicCents)||order.netMusicCents>order.totalMusicCents ||
      !buyerKey(order.buyerKey) || order.buyerKey!==account.buyerKey ||
      account.emailVerified !== true || !paidRoles.has(account.role) ||
      account.disabled !== false || account.hasAdmission !== false ||
      order.redeemed !== false) return null;
  const contribution=order.netMusicCents-terms.extraCostCents;
  if (contribution<terms.minimumContributionCents) return null;
  return {feeWaivedCents:ADMISSION_FEE_CENTS,contributionCents:contribution,planOptional:true};
}
