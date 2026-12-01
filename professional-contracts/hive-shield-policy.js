// Pure policy foundation; no surveillance, external crawling or production enforcement.
const brands=/\b(soundcloud|spotify|facebook|instagram|tiktok|tune\s*core|distrokid|cd baby|ditto music)\b/i;
export function assessPlatformRisk({publicBusinessText='',businessType='',approvedPartner=false,verifiedAbuse=false,verifiedUnauthorizedAccess=false,verifiedScraping=false,commercialSolicitation=false}={}){
 if(verifiedUnauthorizedAccess===true||verifiedScraping===true||verifiedAbuse===true)return {action:'restrict',reason:'verified_abuse'};
 if(approvedPartner===true)return {action:'allow',reason:'approved_partner'};
 if(businessType==='music_distribution')return {action:'restrict_business_features',reason:'partnership_required'};
 if(commercialSolicitation===true&&brands.test(String(publicBusinessText)))return {action:'review',reason:'potential_unauthorized_commercial_solicitation'};
 return {action:'allow',reason:'no_verified_abuse'};
}
// All verified signals and partner approvals must originate from trusted server-side records.
// Brand mentions alone never justify restricting a user. Provide human review and appeal.
