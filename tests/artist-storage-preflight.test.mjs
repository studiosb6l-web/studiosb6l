import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectArtistStorage} from '../scripts/artist-storage-preflight.mjs';
const env={CLOUDFLARE_API_TOKEN:'test-only-placeholder-not-a-credential'};
function provider({publicBucket=false,denied=false,binding=true}={}){
 return async(url,options)=>{
  assert.equal(new URL(url).origin,'https://api.cloudflare.com');assert.equal(options.redirect,'error');
  assert.ok(['GET','POST'].includes(options.method));
  if(options.method==='POST'){
   assert.match(url,/\/d1\/database\/f53175d9-50a7-4b6a-a868-1b10c997efc8\/query$/);
   const {sql}=JSON.parse(options.body);assert.match(sql,/^SELECT name,sql FROM sqlite_master/);assert.doesNotMatch(sql,/INSERT|UPDATE|DELETE|DROP|ALTER|PRAGMA/);
   return Response.json({success:true,result:[{results:[{name:'accounts',sql:'schema'}]}]});
  }
  if(url.endsWith('/settings'))return Response.json({success:true,result:{bindings:[{name:'DB',type:'d1',id:'f53175d9-50a7-4b6a-a868-1b10c997efc8'},...(binding?[{name:'TRACKS',type:'r2_bucket',bucket_name:'studiosb6l-mp3'}]:[]),{name:'SECRET_DO_NOT_OUTPUT',type:'plain_text',text:'not-for-output'}]}});
  if(url.endsWith('/buckets'))return denied?Response.json({success:false,errors:[{message:'raw error must not leak'}]},{status:403}):Response.json({success:true,result:{buckets:[{name:'unrelated-private-data'}]}});
  if(url.endsWith('/domains/managed'))return Response.json({success:true,result:{enabled:publicBucket}});
  if(url.endsWith('/domains/custom'))return Response.json({success:true,result:{domains:[]}});
  assert.fail('Unexpected provider operation');
 };
}
test('inspection uses only GET metadata and a fixed sqlite_master SELECT; never reports readiness or secrets',async()=>{
 const result=await inspectArtistStorage(env,provider());assert.equal(result.ready,false);assert.equal(result.buckets[0].privateVerified,true);assert.equal(result.tracksBound,true);
 assert.doesNotMatch(JSON.stringify(result),/not-for-output|unrelated-private-data|test-only-placeholder/);
});
test('public R2 exposure fails the private-bucket check',async()=>{const r=await inspectArtistStorage(env,provider({publicBucket:true}));assert.equal(r.buckets[0].privateVerified,false);});
test('permission denial and missing binding are recorded without raw provider errors or resource creation',async()=>{const r=await inspectArtistStorage(env,provider({denied:true,binding:false}));assert.equal(r.tracksBound,false);assert.equal(r.r2HttpStatus,403);assert.equal(r.ready,false);assert.doesNotMatch(JSON.stringify(r),/raw error/);});
test('missing credential makes no network request',async()=>{await assert.rejects(inspectArtistStorage({},()=>assert.fail('network used')));});
