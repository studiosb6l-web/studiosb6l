// Private preferences shared by every account category. No advertising data.
function list(input,maxLength=100){
 if(!Array.isArray(input)||input.length>30)return null;
 const values=new Map();
 for(const raw of input){
  if(typeof raw!=='string')return null;
  const value=raw.normalize('NFKC').trim();
  if(!value||value.length>maxLength||/[<>\u0000-\u001f\u007f]/.test(value))return null;
  values.set(value.toLowerCase(),value);
 }
 return [...values.values()];
}
export function validateInterestPreferences(input){
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const topics=list(input.topics),countries=list(input.countries??[],60),languages=list(input.languages??[],60),opportunityTypes=list(input.opportunityTypes??[],60);
 if(!topics||!countries||!languages||!opportunityTypes)return null;
 for(const field of ['notifications','researchConsent'])if(typeof input[field]!=='boolean')return null;
 for(const field of ['learningConsent','emailConsent','pushConsent'])if(input[field]!==undefined&&typeof input[field]!=='boolean')return null;
 if(!['daily','weekly','off'].includes(input.frequency))return null;
 const researchConsent=input.researchConsent;
 return {topics,countries,languages,opportunityTypes,researchConsent,learningConsent:researchConsent&&input.learningConsent===true,notifications:researchConsent&&input.notifications&&input.frequency!=='off',emailConsent:researchConsent&&input.notifications&&input.frequency!=='off'&&input.emailConsent===true,pushConsent:researchConsent&&input.notifications&&input.frequency!=='off'&&input.pushConsent===true,frequency:input.frequency};
}
export function interestResearchTopics(input){
 const preferences=validateInterestPreferences(input);
 return preferences?.researchConsent?preferences.topics:[];
}
