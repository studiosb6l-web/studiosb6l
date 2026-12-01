import { planMarketing } from './marketing-planner.mjs';
export function buildMarketingDashboard(markets, campaigns, copy) {
  const drafts = planMarketing(markets, campaigns, copy);
  const countries = markets.markets.map(m => ({
    country: m.country,
    plannedDrafts: drafts.filter(d => d.country === m.country).length,
    status: 'pending_validation',
    actualVisits: null,
    verifiedRegistrations: null,
    verifiedPaidConversions: null,
    verifiedRevenue: null
  }));
  return {
    mode: 'draft',
    publicationEnabled: false,
    paidSpendEnabled: false,
    plannedDrafts: drafts.length,
    countries,
    actualRevenue: null
  };
}
// Integrate only behind the existing server-side owner authorization.
// This module performs no authentication, persistence or external actions.
