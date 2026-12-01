import test from 'node:test';
import assert from 'node:assert/strict';
import {rankInterestCandidates} from '../cloudflare/interest-recommendation-service.mjs';
const preferences={topics:['Opera'],countries:['Portugal'],languages:['English'],opportunityTypes:['Auditions'],researchConsent:true,notifications:false,learningConsent:false,frequency:'off'};
const db=p=>({prepare(){return {bind(){return this;},async first(){return {preferences_json:JSON.stringify(p)};}};}});
const item={kind:'editorial',verified:true,id:'valid',topics:['Opera'],country:'PT',languages:['en'],opportunityTypes:['Auditions'],relevance:0.5};
test('ranking respects every stored geographic, language and type preference',async()=>{
 const candidates=[item,{...item,id:'country',country:'ES'},{...item,id:'language',languages:['fr']},{...item,id:'type',opportunityTypes:['Festivals']},{...item,id:'unknown',languages:undefined},{...item,id:'expired',expiresAt:1}];
 assert.deepEqual((await rankInterestCandidates(db(preferences),'account',candidates)).map(r=>r.id),['valid']);
 assert.deepEqual(await rankInterestCandidates(db({...preferences,researchConsent:false}),'account',candidates),[]);
});
test('ranking bounds candidate scans and retains the fifty-result cap',async()=>{
 const p={...preferences,countries:[],languages:[],opportunityTypes:[]};
 const candidates=Array.from({length:501},(_,i)=>({...item,id:String(i),verified:i===500}));
 assert.deepEqual(await rankInterestCandidates(db(p),'account',candidates),[]);
 assert.equal((await rankInterestCandidates(db(p),'account',candidates.map(i=>({...i,verified:true})))).length,50);
});
