import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {quotaDDL,consumeSQL} from '../cloudflare/raio-x-export/quota.mjs';
import {planMediaUse,consumeMediaUse} from '../cloudflare/raio-x-export/studio-allowance.mjs';
const start=Date.UTC(2026,11,1),end=Date.UTC(2027,0,1),a='a';
const member={accountId:a,now:start+100,ambassadorActive:false,subscription:{accountId:a,status:'active_paid',source:'verified_subscription',tier:'PRO_BUSINESS',monthlyQuotaPeriodStart:start,monthlyQuotaPeriodEnd:end}};
test('existing Raio-X handler and studio share ten slots in either order',async()=>{
 for(const rxFirst of [true,false]){
 const db=new DatabaseSync(':memory:');db.exec(quotaDDL);
 const d1={prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args)};}};}};
 const rx=()=>db.prepare(consumeSQL).get(a,start,end),studio=()=>consumeMediaUse(d1,{...member,action:'studio_finalize'});
 for(let i=0;i<5;i++)assert.ok(rxFirst?rx():(await studio()).ok);
 for(let i=0;i<5;i++)assert.ok(rxFirst?(await studio()).ok:rx());
 assert.equal((await studio()).reason,'quota_exhausted');assert.equal(rx(),undefined);
 assert.ok((await consumeMediaUse(d1,{...member,action:'studio_finalize',now:end,subscription:{...member.subscription,monthlyQuotaPeriodStart:end,monthlyQuotaPeriodEnd:Date.UTC(2027,1,1)}})).ok);
 db.close();
 }
});
test('Intermédio MP3 only, ambassador remains blocked while active, WAV/Video downloads are not new reservations',()=>{
 const interm={...member,subscription:{...member.subscription,tier:'INTERMEDIATE'}};
 for(const [m,action,format,ok] of [[interm,'rx','mp3',true],[interm,'rx','wav',false],[interm,'studio_finalize',undefined,false],[{...member,ambassadorActive:true},'studio_finalize',undefined,false],[member,'studio_finalize',undefined,true],[member,'download_wav',undefined,false],[member,'download_video',undefined,false],[member,'retake',undefined,false]]) assert.equal(planMediaUse({...m,action,format}).ok,ok);
});
import {privateToolAccess} from '../cloudflare/raio-x-export/access-notice.mjs';
test('entry notices are private, tool-specific and do not mention ambassador status',()=>{
 const ambassador={...member,ambassadorActive:true};
 const rx=privateToolAccess({...ambassador,action:'rx'}),studio=privateToolAccess({...ambassador,action:'studio_finalize'});
 assert.equal(rx.allowed,false);assert.equal(studio.allowed,false);
 assert.match(rx.message,/PRO Intermédio.*PRO Business/);assert.doesNotMatch(studio.message,/Intermédio|embaixador/i);
 assert.match(studio.message,/PRO Business/);
 assert.deepEqual(privateToolAccess({...ambassador,action:'public_catalog'}),{allowed:false});
 assert.deepEqual(privateToolAccess({...member,action:'studio_finalize'}),{allowed:true});
});
