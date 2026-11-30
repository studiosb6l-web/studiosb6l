// Pure planner: no network, publishing, tracking or spending.
export function planMarketing(markets, campaigns, copy) {
  if (markets?.paidSpendAllowed !== false || campaigns?.paidSpendAllowed !== false ||
      markets?.automaticPublishing !== false || campaigns?.automaticPublishing !== false ||
      campaigns?.requiresOwnerApproval !== true || copy?.requiresOwnerApproval !== true) {
    throw new Error("Marketing safety policy missing");
  }
  const drafts = [];
  for (const market of markets.markets) {
    for (const locale of market.locales) {
      const message = copy.copy[locale] ?? copy.copy[locale.split("-")[0]];
      if (!message) continue;
      for (const campaign of campaigns.campaigns) {
        for (const channel of market.candidateChannels) {
          drafts.push({
            id: [market.country, locale, campaign.id, channel].join(":"),
            country: market.country, locale, channel, campaign: campaign.id,
            objective: campaign.objective, message,
            status: "draft", destination: null, publishAllowed: false,
            blockers: ["owner_approval", "regional_validation", "destination_validation", "production_registration_validation"],
            attribution: {utm_source: channel.toLowerCase(), utm_medium: "organic", utm_campaign: campaign.id}
          });
        }
      }
    }
  }
  return drafts;
}
