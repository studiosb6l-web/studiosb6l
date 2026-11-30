// Shared preference validation for all account categories, including VISITOR.
// Persist privately per authenticated account; never use as public profile data.
export function validateInterestPreferences(input){
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 if(!Array.isArray(input.topics)||input.topics.length>30)return null;
 const topics=new Map();
 for(const raw of input.topics){
  if(typeof raw!=='string')return null;
  const topic=raw.normalize('NFKC').trim();
  if(!topic||topic.length>100||/[<>\u0000-\u001f\u007f]/.test(topic))return null;
  topics.set(topic.toLowerCase(),topic);
 }
 if(typeof input.notifications!=='boolean'||typeof input.researchConsent!=='boolean')return null;
 if(!['daily','weekly','off'].includes(input.frequency))return null;
 return {topics:[...topics.values()],researchConsent:input.researchConsent,notifications:input.researchConsent&&input.notifications&&input.frequency!=='off',frequency:input.frequency};
}
export function interestResearchTopics(input){
 const preferences=validateInterestPreferences(input);
 return preferences?.researchConsent?preferences.topics:[];
}
