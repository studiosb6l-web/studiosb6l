import {validateProfile,SECTORS} from './professional-profile-schema.mjs';

// Internal matching input only; entitlement and notification checks belong to delivery.
export function professionalOpportunityInput(input){
 const profile=validateProfile(input);
 if(!profile||!profile.matchingConsent||!profile.available)return null;
 const terms=new Set();
 const add=value=>{
  for(const item of Array.isArray(value)?value:[value]){
   if(typeof item!=='string')continue;
   const term=item.normalize('NFKC').trim().toLowerCase();
   if(term)terms.add(term);
  }
 };
 add(profile.kind);add(SECTORS[profile.kind].label);
 for(const key of ['keywords','specialties','services','seeking','opportunityTypes'])add(profile[key]);
 for(const value of Object.values(profile.details))add(value);
 return {category:profile.kind,terms:[...terms],country:profile.country,preferredCountries:profile.preferredCountries??[],languages:profile.languages??[],workMode:profile.workMode,travelAvailable:profile.travelAvailable??null};
}
