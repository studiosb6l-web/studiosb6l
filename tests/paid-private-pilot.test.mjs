import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {inviteDDL} from '../cloudflare/private-media-pilot/invite.mjs';
import pilot from '../cloudflare/private-media-pilot/worker.mjs';
import {allowanceReceiptDDL} from '../cloudflare/raio-x-export/retry-safe-allowance.mjs';
import {createSessionToken, SESSION_COOKIE} from '../cloudflare/session-tokens.mjs';
import {resolveStagedRxBusinessSession} from '../cloudflare/raio-x-export/staging-business-session.mjs';
import {loadPaidMembership} from '../cloudflare/paid-subscription-store.mjs';
import {loadActiveAmbassadorGrant} from '../cloudflare/ambassador-entitlement-store.mjs';
import {labelStagingEntry} from '../cloudflare/label-staging-entry.mjs';
import {reserveRxExport} from '../cloudflare/raio-x-export/route.mjs';
import {consumeMediaUse} from '../cloudflare/raio-x-export/studio-allowance.mjs';
import {quotaDDL} from '../cloudflare/raio-x-export/quota.mjs';

const staging = 'https://studiosb6l-artists-api-sandbox.studiosb6l.workers.dev';
const production = 'https://studiosb6l-artists-api.studiosb6l.workers.dev';

async function setup(t) {
  const d=new DatabaseSync(':memory:');
  t.after(()=>d.close());
  d.exec(`
    CREATE TABLE sessions(token_hash PRIMARY KEY,user_id,role,verified,mfa_verified,disabled,expires_at);
    CREATE TABLE accounts(id PRIMARY KEY,verified,disabled,role,email,password_hash);
    CREATE TABLE account_onboarding(account_id PRIMARY KEY,email_verified_at,paid_at,revoked_at);
    CREATE TABLE payhip_admission_payments(account_id PRIMARY KEY,revoked_at);
    CREATE TABLE paid_subscription_entitlements(account_id PRIMARY KEY,plan,verified_at,paid_until,revoked_at);
    CREATE TABLE ambassador_invites(id PRIMARY KEY,redeemed_by,redeemed_at,revoked_at);
    CREATE TABLE ambassador_grants(account_id PRIMARY KEY,invite_id,revoked_at);
  `+quotaDDL+';'+allowanceReceiptDDL+inviteDDL);
  const ts=Date.now(), begin=ts-60000, end=begin+30*86400000;
  const tokens={};
  for(const [id,role,plan] of [['business','artist','PRO_BUSINESS'],['pro','artist','PRO'],['visitor','visitor',null],['other','artist','PRO_BUSINESS']]){
    const {token,hash}=await createSessionToken();
    tokens[id]=token;
    d.prepare('INSERT INTO sessions VALUES (?,?,?,1,0,0,?)').run(hash,id,role,ts+60000);
    d.prepare('INSERT INTO accounts(id,verified,disabled,role) VALUES (?,1,0,?)').run(id,role);
    d.prepare('INSERT INTO account_onboarding VALUES (?,?,?,NULL)').run(id,ts,ts);
    d.prepare('INSERT INTO payhip_admission_payments VALUES (?,NULL)').run(id);
    if(plan)d.prepare('INSERT INTO paid_subscription_entitlements VALUES (?,?,?,?,NULL)').run(id,plan,ts,ts+30000);
  }
  const DB={
    prepare(sql){return {bind:(...args)=>({
      first:async()=>d.prepare(sql).get(...args)??null,
      run:async()=>d.prepare(sql).run(...args),
      execute:()=>({success:true,results:d.prepare(sql).all(...args)}),
    })};},
    async batch(statements){
      d.exec('BEGIN');
      try {
        const results=statements.map(statement=>statement.execute());
        d.exec('COMMIT');
        return results;
      } catch(error) {
        d.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const env={DB,RX_PRIVATE_PILOT_ONLY:'true',LABEL_RECORDING_GATE_ENABLED:'true',LABEL_RECORDING_STAGING_ONLY:'true',
    PRIVATE_MEDIA_PILOT_ENABLED:'true',PRIVATE_MEDIA_PILOT_ACCOUNT_ID:'business',
    PILOT_ASSETS:{fetch:async()=>new Response('private page')},
    PAID_SUBSCRIPTIONS_VERIFIED:'true',AMBASSADOR_ENABLED:'true',STOP_SERVICE:'false',
    AUTH_RATE_LIMIT:{limit:async()=>({success:true})}};
  const requ=(id,path,opts={})=>{
    const {origin=staging,requestOrigin=origin,fetchSite='same-origin',method='GET',body,authorization}=opts;
    return new Request(origin+path,{method,headers:{Origin:requestOrigin,'Content-Type':'application/json',
      'CF-Connecting-IP':'192.0.2.1','Sec-Fetch-Site':fetchSite,...(authorization?{Authorization:authorization}:{}),...(id?{Cookie:SESSION_COOKIE+'='+tokens[id]}:{})},...(body?{body:JSON.stringify(body)}:{})});
  };
  // Only for this in-memory pilot. Production quota window calculation and the
  // Intermediate provider-plan mapping must be verified before wiring the route.
  const read=async(request)=>{
    const session=await resolveStagedRxBusinessSession(request,env);
    if(!session)return null;
    const accountId=session.userId;
    const [m,ambassadorActive]=await Promise.all([loadPaidMembership(accountId,env),loadActiveAmbassadorGrant(env,accountId)]);
    return {accountId,ambassadorActive,subscription:m?.plan==='PRO_BUSINESS'
      ? {source:'verified_subscription',status:'active_paid',tier:m.plan,accountId,monthlyQuotaPeriodStart:begin,monthlyQuotaPeriodEnd:end}:null};
  };
  const label=(id,origin)=>labelStagingEntry(requ(id,'/api/label/staging-access',{origin}),env);
  const rx=(id,format='wav')=>reserveRxExport(requ(id,'/api/rx-export',{method:'POST',body:{format}}),
      {enabled:true,origin:staging,resolveAccount:read,rateLimit:async()=>true,db:DB,now:()=>ts});
  const finalize=async(id)=>{
    if((await label(id)).status!==200)return {ok:false,reason:'denied'};
    const verified=await read(requ(id,'/api/rx-export',{method:'POST'}));
    return consumeMediaUse(DB,{...verified,action:'studio_finalize',now:ts});
  };
  return {d,label,rx,finalize,requ,env,used:id=>d.prepare('SELECT used FROM rx_export_quota WHERE account_id=?').get(id)?.used??0};
}

test('one verified Business account shares the ten-use quota between isolated tools',async(t)=>{
  const f=await setup(t);
  const l=await f.label('business');
  assert.equal(l.status,200);
  assert.deepEqual(await l.json(),{success:true,allowed:true,recordingEnabled:false});
  assert.equal((await f.rx('business','mp3')).status,403);
  for(let n=0;n<5;n++)assert.equal((await f.rx('business')).status,200);
  for(let n=0;n<5;n++)assert.deepEqual(await f.finalize('business'),{ok:true,remaining:4-n});
  assert.equal(f.used('business'),10);
  assert.equal((await f.rx('business')).status,409);
  assert.deepEqual(await f.finalize('business'),{ok:false,reason:'quota_exhausted'});
  assert.equal((await f.rx('other')).status,200);
  assert.equal(f.used('other'),1);
});

test('both tools deny unpaid, insufficient plan, revoked or expired sessions',async(t)=>{
  const f=await setup(t);
  assert.equal((await f.label()).status,403);
  assert.equal((await f.rx()).status,401);
  for(const id of ['pro','visitor']){
    assert.equal((await f.label(id)).status,403);
    assert.ok([401,403].includes((await f.rx(id)).status));
    assert.equal(f.used(id),0);
  }
  f.d.exec("UPDATE paid_subscription_entitlements SET revoked_at=1 WHERE account_id='business'");
  assert.equal((await f.label('business')).status,403);
  assert.equal((await f.rx('business')).status,403);
  f.d.exec("UPDATE paid_subscription_entitlements SET revoked_at=NULL,paid_until=1 WHERE account_id='business'");
  assert.equal((await f.label('business')).status,403);
  assert.equal((await f.rx('business')).status,403);
  assert.equal(f.used('business'),0);
});

test('paid ambassador is denied in both tools; Label production URL stays unavailable',async(t)=>{
  const f=await setup(t);
  f.d.exec("INSERT INTO ambassador_invites VALUES ('i','business',1,NULL); INSERT INTO ambassador_grants VALUES ('business','i',NULL)");
  assert.equal((await f.label('business')).status,403);
  assert.equal((await f.rx('business')).status,403);
  assert.equal(f.used('business'),0);
  assert.equal((await f.label('other',production)).status,404);
});

test('pilot adapter keeps production, cross-origin and non-cookie requests closed',async t=>{
 const f=await setup(t);
 for(const opts of [{origin:production},{requestOrigin:production},{fetchSite:'cross-site'},{authorization:'Bearer placeholder'}]){
   assert.equal(await resolveStagedRxBusinessSession(f.requ('business','/api/rx-export',{method:'POST',...opts}),f.env),null);
 }
 const req=f.requ('business','/api/rx-export',{method:'POST'});
 assert.equal(await resolveStagedRxBusinessSession(req,{...f.env,RX_PRIVATE_PILOT_ONLY:'false'}),null);
 assert.equal((await resolveStagedRxBusinessSession(req,f.env)).userId,'business');
});


test('private browser routes allow one Business account and count each operation once',async t=>{
  const f=await setup(t);
  const api='/ensaio/api';
  const fetch=(path=api,id='business',options)=>pilot.fetch(f.requ(id,path,options),f.env);
  const post=async(action,operation)=>{
    const plain=f.requ('business',api,{method:'POST'});
    const headers=new Headers(plain.headers);
    headers.set('X-Pilot-Action',action);
    headers.set('X-Pilot-Operation',operation);
    return pilot.fetch(new Request(plain,{headers}),f.env);
  };
  assert.equal(await (await fetch('/ensaio/')).text(),'private page');
  assert.equal((await fetch('/ensaio/','other')).status,403);
  assert.equal((await fetch('/ensaio/',null)).status,403);
  assert.equal((await fetch('/ensaio/','business',{origin:production})).status,404);
  assert.equal((await fetch(api,'business',{method:'POST',requestOrigin:production})).status,403);
  assert.equal((await fetch(api,'business',{method:'POST',body:{media:'invalid'}})).status,400);
  assert.equal((await fetch('/ensaio/pilot.mjs')).status,404);
  const postBody=async(body,length)=>{
    const plain=f.requ('business',api,{method:'POST'});
    const headers=new Headers(plain.headers);
    if(length!==undefined)headers.set('Content-Length',length);
    headers.set('X-Pilot-Action','rx');
    headers.set('X-Pilot-Operation',crypto.randomUUID());
    return pilot.fetch(new Request(plain,{headers,body,duplex:'half'}),f.env);
  };
  assert.equal((await postBody(new Uint8Array([0]))).status,400);
  assert.equal((await postBody(new Uint8Array([0]),'0')).status,400);
  assert.equal((await postBody(new Uint8Array(0),'0')).status,200);
  assert.equal(f.used('business'),1);
  f.d.exec('DELETE FROM media_use_receipts; DELETE FROM rx_export_quota');
  const operation=crypto.randomUUID();
  const first=await (await post('rx',operation)).json();
  assert.equal(first.remaining,9);
  assert.deepEqual(await (await post('rx',operation)).json(),first);
  assert.equal((await post('studio_finalize',operation)).status,400);
  for(let n=0;n<9;n++)assert.equal((await post('studio_finalize',crypto.randomUUID())).status,200);
  assert.equal((await post('rx',crypto.randomUUID())).status,409);
  assert.equal((await post('rx',operation)).status,200);
  assert.equal((await (await fetch()).json()).remaining,0);
  f.d.exec("UPDATE paid_subscription_entitlements SET revoked_at=1 WHERE account_id='business'");
  assert.equal((await post('rx',operation)).status,403);
  assert.equal((await fetch('/ensaio/portal.mjs')).status,403);
});


test('one-time staging code creates a secure session only for the allowlisted account',async t=>{
  const f=await setup(t);
  const business=await createSessionToken();
  const other=await createSessionToken();
  const insert=f.d.prepare('INSERT INTO media_pilot_invites VALUES (?,?,?,NULL)');
  insert.run(business.hash,'business',Date.now()+60_000);
  insert.run(other.hash,'other',Date.now()+60_000);
  const login=async(code,origin=staging)=>{
    const body=JSON.stringify({code});
    return pilot.fetch(new Request(staging+'/ensaio/entrar/',{method:'POST',
      headers:{'Origin':origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json',
        'Content-Length':String(Buffer.byteLength(body)),'CF-Connecting-IP':'192.0.2.1'},body}),f.env);
  };
  assert.equal((await login(business.token,production)).status,403);
  assert.equal((await login(other.token)).status,401);
  const attempts=await Promise.all([login(business.token),login(business.token)]);
  assert.deepEqual(attempts.map(response=>response.status).sort(),[200,401]);
  const granted=attempts.find(response=>response.ok);
  assert.deepEqual(await granted.json(),{ok:true});
  const cookie=granted.headers.get('Set-Cookie');
  assert.match(cookie,/; HttpOnly; Secure; SameSite=Strict;/);
  const access=await pilot.fetch(new Request(staging+'/ensaio/api',{headers:{
    Cookie:cookie.split(';')[0],'Sec-Fetch-Site':'same-origin','CF-Connecting-IP':'192.0.2.1'}}),f.env);
  assert.deepEqual(await access.json(),{ok:true,remaining:10});
});

test('the same sandbox account reaches both private full pages; camera is limited to Label',async t=>{
  const f=await setup(t);
  const routes=['/ensaio/label/','/ensaio/raio-x/','/ensaio/label-pilot.mjs','/ensaio/raiox-pilot.mjs'];
  const fetch=(path,id,opts)=>pilot.fetch(f.requ(id,path,opts),f.env);
  for(const path of routes){
    for(const id of [null,'other','pro','visitor']) assert.equal((await fetch(path,id)).status,403);
    assert.equal((await fetch(path,'business',{origin:production})).status,404);
    assert.equal((await fetch(path,'business')).status,200);
  }
  assert.equal((await fetch('/ensaio/label/','business')).headers.get('Permissions-Policy'),'microphone=(self), camera=(self)');
  assert.equal((await fetch('/ensaio/raio-x/','business')).headers.get('Permissions-Policy'),'microphone=(), camera=()');
  f.d.exec("UPDATE paid_subscription_entitlements SET revoked_at=1 WHERE account_id='business'");
  for(const path of routes) assert.equal((await fetch(path,'business')).status,403);
});
