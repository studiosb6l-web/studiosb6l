import test from 'node:test';
import assert from 'node:assert/strict';
import {planHiveJobs} from '../cloudflare/hive-priority-policy.mjs';
const jobs=[{id:'growth',engine:'GROWTH',units:5,paid:false},{id:'finance',engine:'FINANCE',units:5,paid:false},{id:'search',engine:'GLOBAL_SEARCH',units:5,paid:false}];
const base={jobs,used:60,limit:100,stopped:false,verified:true};
test('critical engines first within shared quota',()=>assert.deepEqual(planHiveJobs(base),['finance','search']));
test('stop and missing verification deny all',()=>{assert.deepEqual(planHiveJobs({...base,stopped:true}),[]);assert.deepEqual(planHiveJobs({...base,verified:false}),[]);});
test('reject paid unknown and duplicate jobs',()=>assert.deepEqual(planHiveJobs({...base,used:0,jobs:[...jobs,jobs[1],{id:'paid',engine:'FINANCE',units:1,paid:true},{id:'unknown',engine:'OTHER',units:1,paid:false}]}),['finance','search','growth']));
test('never consume reserve',()=>assert.deepEqual(planHiveJobs({...base,used:70}),[]));

test('SUPER HIVE recognizes all new engines under one shared ceiling',()=>{
 const engines=['OPPORTUNITIES','ARTISTS','EDUCATION','DANCE','FILM_TV','NEWS','TRANSLATION','DELIVERY','ACQUISITION','EVENTS','SEO','PERFORMANCE'];
 const jobs=engines.map(engine=>({id:engine,engine,units:1,paid:false}));
 assert.equal(planHiveJobs({...base,used:0,jobs}).length,12);
 assert.deepEqual(planHiveJobs({...base,used:68,jobs}),['OPPORTUNITIES','EDUCATION']);
 assert.deepEqual(planHiveJobs({...base,used:70,jobs}),[]);
 assert.deepEqual(planHiveJobs({...base,used:0,jobs,verified:false}),[]);
 assert.deepEqual(planHiveJobs({...base,used:0,jobs:jobs.map(j=>({...j,paid:true}))}),[]);
});
