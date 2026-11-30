// Eligibility only: no ad requests, billing, or tracking are performed here.
export function interestAdvertisingEligibility(env={},context={}){
 const disabled={content:false,search:false};
 if(context.surface!=='interest-content'&&context.surface!=='interest-search')return disabled;
 if(context.consentGranted!==true||context.eligibleContent!==true)return disabled;
 const publisher=typeof env.ADSENSE_PUBLISHER_ID==='string'&&/^pub-[0-9]{16}$/.test(env.ADSENSE_PUBLISHER_ID);
 if(!publisher)return disabled;
 return {
  content:context.surface==='interest-content'&&env.ADSENSE_CONTENT_ENABLED==='true'&&env.ADSENSE_CONTENT_APPROVED==='true'&&typeof env.ADSENSE_CONTENT_SLOT==='string'&&/^[0-9]+$/.test(env.ADSENSE_CONTENT_SLOT),
  search:context.surface==='interest-search'&&context.userInitiatedSearch===true&&env.ADSENSE_SEARCH_ENABLED==='true'&&env.ADSENSE_SEARCH_APPROVED==='true'&&typeof env.ADSENSE_SEARCH_STYLE_ID==='string'&&/^[0-9]+$/.test(env.ADSENSE_SEARCH_STYLE_ID)
 };
}
