import {AGENTS} from './b6l-intelligence-core.mjs';
const DAY=86400000;
function ready(env,permit,now){
 return env?.DB && env.STOP_SERVICE==='false' && env.PREVIEW_ISOLATED!=='true' && env.INTELLIGENCE_MEMORY_ENABLED==='true' && permit?.verified===true && permit?.reserved===true && permit?.service==='intelligence-d1' && Number.isSafeInteger(now) && now>=0 && Number.isSafeInteger(permit.expiresAt) && permit.expiresAt>now;
}
// Internal only. Caller must reserve actual D1 quota before each operation.
// Never accept permit or evidence directly from a browser.
export async function recordOutcome(env,permit,e,now){
 if(!ready(env,permit,now)||!e||e.verified!==true||e.aggregateUseAllowed!==true||!AGENTS.includes(e.agent)||typeof e.id!=='string'||!/^[a-f0-9]{64}$/.test(e.id)||typeof e.success!=='boolean'||!Number.isSafeInteger(e.observedAt)||e.observedAt<0||e.observedAt>now||now-e.observedAt>30*DAY)return false;
 try{
 const r=await env.DB.prepare('INSERT INTO hive_intelligence_outcomes(id,agent,observed_at,success) VALUES(?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(e.id,e.agent,e.observedAt,Number(e.success)).run();
 return r?.success===true&&r?.meta?.changes===1;
 }catch{return false;}
}
export async function readOutcomes(env,permit,now){
 if(!ready(env,permit,now))return null;
 try{
 const r=await env.DB.prepare('SELECT id,agent,observed_at,success FROM hive_intelligence_outcomes INDEXED BY hive_intelligence_outcomes_recent WHERE observed_at BETWEEN ? AND ? ORDER BY observed_at DESC,id LIMIT 1000').bind(Math.max(0,now-30*DAY),now).all();
 if(r?.success!==true||!Array.isArray(r.results))return null;
 return r.results.map(e=>({id:e.id,agent:e.agent,observedAt:e.observed_at,success:e.success===1,verified:true,aggregateUseAllowed:true}));
 }catch{return null;}
}

 // Conservative work units cover index/table reads and writes, not merely requests.
 // Provision each unit against remaining headroom in BOTH D1 quota dimensions.
 // The local window never replaces fresh account-wide provider measurements.
 const MEMORY_WRITE_UNITS=16, MEMORY_READ_UNITS=2048;
 // Window identifier comes only from deployment configuration.
 async function reserveMemory(env,now,units){
  if(!env?.DB||env.STOP_SERVICE!=='false'||env.PREVIEW_ISOLATED==='true'||env.INTELLIGENCE_MEMORY_ENABLED!=='true'||!Number.isSafeInteger(now)||now<0||now>=Number.MAX_SAFE_INTEGER)return null;
  const {reserveHiveQuota}=await import('./hive-quota-reservation.mjs');
  if(!await reserveHiveQuota(env.DB,{service:'intelligence-d1',windowId:env.INTELLIGENCE_QUOTA_WINDOW,units,now}))return null;
  return {verified:true,reserved:true,service:'intelligence-d1',expiresAt:now+1};
 }
 export async function recordReservedOutcome(env,e,now=Date.now()){
  const permit=await reserveMemory(env,now,MEMORY_WRITE_UNITS);
  return permit?recordOutcome(env,permit,e,now):false;
 }
 export async function readReservedOutcomes(env,now=Date.now()){
  const permit=await reserveMemory(env,now,MEMORY_READ_UNITS);
  return permit?readOutcomes(env,permit,now):null;
 }

 // Advisory snapshot backed by reserved persistent memory; never trust supplied outcomes.
 export async function reviewReservedIntelligence(env,input,now=Date.now()){
  const {intelligenceCore}=await import('./b6l-intelligence-core.mjs');
  const preliminary=intelligenceCore({...input,now,outcomes:[]});
  if(preliminary.status!=='advisory')return preliminary;
  const outcomes=await readReservedOutcomes(env,now);
  if(outcomes===null)return {status:'review_required',agents:[],executionAuthorized:false};
  return intelligenceCore({...input,now,outcomes});
 }
