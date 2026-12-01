import {matchesOpportunityPreferences} from './opportunity-preference-filter.mjs';
import {readInterestPreferences} from './interest-preferences-store.mjs';
import {readInterestLearning} from './interest-learning-store.mjs';
import {editorialRelevance} from './interest-learning.mjs';

// Internal service: candidates must already be vetted editorial content.
export async function rankInterestCandidates(db,accountId,candidates){
 const preferences=await readInterestPreferences(db,accountId);
 if(!preferences?.researchConsent||!Array.isArray(candidates))return [];
 const normalize=t=>typeof t==='string'?t.normalize('NFKC').trim().toLowerCase():'';
 const allowed=new Set(preferences.topics.map(normalize));
 const weights=new Map((preferences.learningConsent?await readInterestLearning(db,accountId):[]).map(r=>[r.topic,r.weight]));
 const ranked=[];
 const seen=new Set();
 for(const item of candidates.slice(0,500)){
  if(!item||item.kind!=='editorial'||item.verified!==true||typeof item.id!=='string'||!item.id||seen.has(item.id)||!Array.isArray(item.topics))continue;
  if(!matchesOpportunityPreferences(item,preferences))continue;
  if(item.expiresAt!=null&&(!Number.isFinite(item.expiresAt)||item.expiresAt<=Date.now()))continue;
  const matches=[...new Set(item.topics.map(normalize).filter(t=>allowed.has(t)))];
  if(!matches.length)continue;
  const score=editorialRelevance(item.relevance,matches.map(t=>weights.get(t)??0),preferences.learningConsent);
  if(score===null)continue;
  seen.add(item.id);
  ranked.push({id:item.id,score,matchedTopics:matches});
 }
 return ranked.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,50);
}
