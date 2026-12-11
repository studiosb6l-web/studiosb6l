import test from 'node:test';
import assert from 'node:assert/strict';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {vocalistOpportunities,VOCALIST_OPPORTUNITIES,VOCALIST_APPLICATIONS,LEGACY_APPLICATION} from '../cloudflare/vocalist-opportunities.mjs';
const now=Date.parse('2026-12-11T17:00:00Z');
const paidUrl='https://opera.varbi.com/private/audition';
const oldUrl='https://example.test/legacy-audition';
const paths=[VOCALIST_APPLICATIONS,LEGACY_APPLICATION+'?id=official-legacy'];
const secrets={VOCALIST_APPLICATION_LINKS:JSON.stringify({gothenburg:paidUrl,barcelona:'https://example.test/not-approved'}),LEGACY_APPLICATION_LINKS:JSON.stringify({'official-legacy':[oldUrl,'2026-12-30']})};
const fixture=(role,plan,paidUntil=now+1000,revoked=false)=>({...secrets,PAID_SUBSCRIPTIONS_VERIFIED:'true',DB:{prepare(sql){
 return {bind(...args){return {async all(){return {results:[]}},async first(){
  if(sql.includes('opportunity_application_links'))return {results:[]};
  if(sql.includes('FROM sessions'))return {user_id:'fixture',role,verified:1,disabled:0,expires_at:Date.now()+10000};
  assert.match(sql,/s.revoked_at IS NULL.*s.paid_until>\?/);assert.deepEqual(args,['fixture',now,now]);
  return revoked?null:{plan,paid_until:paidUntil};
 }}}};
}}});
const request=(path,signed=false)=>new Request(ACCOUNT_ORIGIN+path,{headers:signed?{Cookie:'__Host-b6l_session='+ 'a'.repeat(43)}:{}});
test('public page shows flags and cities and never reads or sends application destinations',async()=>{
 const res=await vocalistOpportunities(request(VOCALIST_OPPORTUNITIES),{get VOCALIST_APPLICATION_LINKS(){throw Error('secret accessed');}},now);
 assert.equal(res.status,200);
 const html=await res.text();
 assert.equal([...html.matchAll(/<article /g)].length,59);
 assert.match(html,/🇪🇸 Barcelona/);
 assert.doesNotMatch(html,/Official application|opera\.varbi|example\.test/);
});
test('both private routes deny guests, visitors, unrecognised, expired, owner or revoked access',async()=>{
 for(const path of paths){
  const guest=await vocalistOpportunities(request(path),secrets,now);assert.equal(guest.status,401);
  assert.doesNotMatch(await guest.text(),/private\/audition|legacy-audition/);
  for(const env of [fixture('visitor','PRO'),fixture('owner','PRO'),fixture('ambassador','BASIC'),fixture('professional','PRO',now),fixture('professional','PRO',now+1000,true)]){
   const res=await vocalistOpportunities(request(path,true),env,now);
   assert.equal(res.status,403);
   assert.doesNotMatch(await res.text(),/private\/audition|legacy-audition/);
  }
 }
});
test('only all three verified paid tiers get application links, from allowed destinations',async()=>{
 for(const plan of ['PRO','MASTER_PRO','PRO_BUSINESS'])for(const [i,path] of paths.entries()){
  const res=await vocalistOpportunities(request(path,true),fixture('professional',plan),now);
  assert.equal(res.status,200);
  assert.equal(res.headers.get('Cache-Control'),'private, no-store');
  assert.match(res.headers.get('X-Robots-Tag'),/noindex/);
  const html=await res.text();
  assert.ok(html.includes(i?oldUrl:paidUrl));assert.doesNotMatch(html,/not-approved/);
 }
});
