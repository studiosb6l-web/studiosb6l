import {reviewHive} from './hive-central-review.mjs';

// Internal, deterministic advisory layer. No network, billing or execution.
export const AGENTS=Object.freeze(['opportunities','artists','business','education','dance','film','news','language','matching','security','finance','delivery','growth','events','seo','performance']);
export function intelligenceCore(input={}){
 const review=reviewHive(input);
 if(review.status!=='advisory')return {status:review.status,agents:[],executionAuthorized:false};
 const evidence=Array.isArray(input.outcomes)?input.outcomes:[];
 const seen=new Set(), totals=new Map();
 for(const e of evidence){
  if(!e||e.verified!==true||e.aggregateUseAllowed!==true||!AGENTS.includes(e.agent)||typeof e.id!=='string'||!e.id||seen.has(e.id)||!Number.isSafeInteger(e.observedAt)||e.observedAt<0||e.observedAt>input.now||input.now-e.observedAt>30*86400000||typeof e.success!=='boolean')continue;
  seen.add(e.id);
  const t=totals.get(e.agent)||{samples:0,successes:0};
  t.samples++;if(e.success)t.successes++;totals.set(e.agent,t);
 }
 const agents=AGENTS.map(agent=>{
  const t=totals.get(agent)||{samples:0,successes:0};
  return {agent,...t,observedSuccessRate:t.samples>=20?t.successes/t.samples:null};
 });
 return {status:'advisory',agents,review,executionAuthorized:false};
}
