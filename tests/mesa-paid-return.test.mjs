import {createHash} from 'node:crypto';
import {setImmediate as settle} from 'node:timers/promises';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import {accountPortal} from '../cloudflare/account-portal.mjs';

test('paid Mesa return preserves the portal CSP, restricts destination and leaves other entry flows alone',async()=>{
 const p=accountPortal();
 const html=await p.text();
 const script=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
 assert.ok(script);
 const hash=createHash('sha256').update(script).digest('base64');
 assert.ok(p.headers.get('Content-Security-Policy').includes("'sha256-"+hash+"'"));
 const redirectsFor=async(search,user)=>{
  const nodes=new Map();
  const lookup=id=>{if(!nodes.has(id))nodes.set(id,{addEventListener(){}});return nodes.get(id);};
  const replaced=[];
  runInNewContext(script,{URLSearchParams,location:{search,replace:path=>replaced.push(path)},
   fetch:async()=>({ok:true,json:async()=>({success:true,user})}),
   document:{getElementById:lookup,body:{dataset:{}}}});
  await settle();
  return replaced;
 };
 const business={id:'synthetic-business',role:'artist'},visitor={id:'synthetic-visitor',role:'visitor'};
 assert.deepEqual(await redirectsFor('?flow=mesa-paid&lang=pt',business),['/estudio/stems/?lang=pt']);
 assert.deepEqual(await redirectsFor('?flow=mesa-paid&lang=%2F%2Fforged.invalid&return_to=https%3A%2F%2Fforged.invalid',business),['/estudio/stems/']);
 assert.deepEqual(await redirectsFor('?return_to=https%3A%2F%2Fforged.invalid',business),[]);
 assert.deepEqual(await redirectsFor('?flow=mesa-trial',visitor),['/estudio/stems/teste/']);
 assert.deepEqual(await redirectsFor('?flow=mesa-trial',business),[]);
 assert.deepEqual(await redirectsFor('?flow=mesa-paid',null),[]);
});
