import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createSessionToken} from '../cloudflare/session-tokens.mjs';

const worker='studiosb6l-artists-api-sandbox';
const origin='https://'+worker+'.studiosb6l.workers.dev';
const cloudflare='https://api.cloudflare.com/client/v4/accounts/8ada1c4a636906c35b369d4d682f6d4e';
const dbId='54a94461-1d2e-4af5-91d0-4702b05aab69';
const database=cloudflare+'/d1/database/'+dbId;
const fixtures={
 monthly:{id:'b6l-sandbox-fixture-01',email:'subscription-fixture@b6l.invalid'},
 annual:{id:'b6l-sandbox-fixture-02',email:'subscription-annual-fixture@b6l.invalid'},
 managed:{id:'b6l-sandbox-fixture-03',email:'subscription-managed-fixture@b6l.invalid'}
};
const amounts={month:1499,year:14990};
const sessionMs=180000;

class SandboxCheckError extends Error {}
function check(condition,message){if(!condition)throw new SandboxCheckError(message);}
async function json(response){return await response.json().catch(()=>null);}

export async function makeSandboxCheckout({interval,apiToken,fetchFn=fetch,now=Date.now,scenario='monthly'}){
 check(Object.hasOwn(amounts,interval),'Select month or year.');
 check(Object.hasOwn(fixtures,scenario)&&(scenario!=='annual'||interval==='year'),'Select a supported isolated scenario.');
 const {id:accountId,email}=fixtures[scenario];
 const fixtureIds=Object.values(fixtures).map(fixture=>fixture.id);
 check(typeof apiToken==='string'&&apiToken.length>0,'An existing Cloudflare operator token is required.');
 const fetchBounded=(url,options={})=>fetchFn(url,{...options,redirect:'error',signal:AbortSignal.timeout(20000)});
 async function management(url,body){
  const r=await fetchBounded(url,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+apiToken,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  const data=await json(r);
  check(r.ok&&data?.success===true,'Verified test resource management request failed (HTTP '+r.status+').');
  return data.result;
 }
 async function query(sql,params=[]){
  const results=await management(database+'/query',{sql,params});
  check(Array.isArray(results)&&results.length===1&&results[0]?.success===true,'Isolated D1 query did not succeed.');
  return results[0];
 }
 const target=await management(database);
 check(target?.uuid===dbId&&target?.name==='studiosb6l-artists-sandbox-db','The D1 identity does not match the existing isolated sandbox.');
 const settings=await management(cloudflare+'/workers/scripts/'+worker+'/settings');
 const bindings=settings?.bindings;
 check(Array.isArray(bindings),'Cannot verify the test Worker bindings.');
 const binding=(name,type)=>bindings.find(b=>b?.name===name&&b?.type===type);
 check(binding('DB','d1')?.id===dbId&&binding('SUBSCRIPTION_SANDBOX_DB','d1')?.id===dbId,'The test Worker does not bind to the verified isolated database.');
 const fixtureSetting=binding('SUBSCRIPTION_SANDBOX_ACCOUNT_ID','plain_text');
 check(fixtureSetting?.text===accountId,'The test Worker is not restricted to the approved fixture.');
 check(['SUBSCRIPTION_SANDBOX_KEY','SUBSCRIPTION_SANDBOX_WEBHOOK_KEY','SUBSCRIPTION_SANDBOX_WEBHOOK_SECRET'].every(name=>binding(name,'secret_text')),'A required Stripe test secret binding is missing.');
 check(String(binding('AUTH_RATE_LIMIT','ratelimit')?.namespace_id)==='2026120401'&&String(binding('SUBSCRIPTION_SANDBOX_WEBHOOK_RATE_LIMIT','ratelimit')?.namespace_id)==='2026120402','Cannot confirm both isolated rate-limit bindings.');
 for(const [name,value] of [
  ['STOP_SERVICE','false'],['LOGIN_ENABLED','false'],['REGISTRATION_ENABLED','false'],
  ['SUBSCRIPTION_SANDBOX_ENABLED','true'],['SUBSCRIPTION_SANDBOX_WEBHOOK_ENABLED','true'],['SUBSCRIPTION_SANDBOX_DB_VERIFIED','true']
 ])check(binding(name,'plain_text')?.text===value,'An explicit sandbox safety gate is not as expected: '+name+'.');
 const health=await fetchBounded(origin+'/health'), healthData=await json(health);
 check(health.ok&&healthData?.service===worker&&healthData.mode==='sandbox'&&healthData.checkoutEnabled===true&&healthData.databaseBindings===true,'The isolated Worker is not enabled for Checkout.');
 const fixture=(await query(`SELECT
   (SELECT COUNT(*) FROM accounts WHERE id NOT IN (?, ?, ?)) AS unexpected_accounts,
   (SELECT COUNT(*) FROM accounts a JOIN account_onboarding o ON o.account_id=a.id JOIN payhip_admission_payments p ON p.account_id=a.id
    WHERE a.id=? AND a.email=? AND a.role='artist' AND a.password_hash='NOT_A_LOGIN_PASSWORD'
      AND a.verified=1 AND a.disabled=0 AND o.email_verified_at IS NOT NULL AND o.paid_at IS NOT NULL AND o.revoked_at IS NULL
      AND p.revoked_at IS NULL) AS fixture,
   (SELECT COUNT(*) FROM paid_subscription_entitlements WHERE account_id=?) AS recorded`,[...fixtureIds,accountId,email,accountId])).results?.[0];
 check(fixture?.unexpected_accounts===0&&fixture?.fixture===1,'The database is not restricted to the approved synthetic fixtures.');
 check(fixture.recorded===0,'This fixture already has an entitlement record; use an explicitly reviewed isolated scenario for a second subscription.');

 const {token,hash}=await createSessionToken();
 const issuedAt=now(),expiresAt=issuedAt+sessionMs;
 check(Number.isSafeInteger(expiresAt),'Invalid session clock.');
 try{
  const result=await query(`INSERT INTO sessions(token_hash,user_id,role,verified,mfa_verified,disabled,expires_at)
    SELECT ?,a.id,a.role,1,0,0,? FROM accounts a WHERE a.id=? AND a.email=? AND a.role='artist' AND a.verified=1 AND a.disabled=0
    AND NOT EXISTS (SELECT 1 FROM sessions s WHERE s.user_id=a.id AND s.disabled=0 AND s.expires_at>?)
    AND NOT EXISTS (SELECT 1 FROM paid_subscription_entitlements e WHERE e.account_id=a.id)`,[hash,expiresAt,accountId,email,issuedAt]);
  check(result.meta?.changes===1,'The synthetic session was not issued.');
  const r=await fetchBounded(origin+'/api/billing/stripe/sandbox-checkout/'+interval,{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+token}});
  const body=await json(r);
  const hints=[
   ['test-price','price-verification','test-product','product-verification','stripe-checkout','checkout-verification'].includes(body?.stage)?body.stage:'',
   ['StripeAuthenticationError','StripePermissionError','StripeInvalidRequestError','StripeRateLimitError','StripeIdempotencyError','other'].includes(body?.category)?body.category:'',
   ['automatic_tax','integration_identifier','line_items','success_url','cancel_url'].includes(body?.parameter)?body.parameter:''
  ].filter(Boolean);
  check(r.ok&&body?.test===true&&body.interval===interval&&body.subtotalCents===amounts[interval],'Authenticated test Checkout was not confirmed (HTTP '+r.status+').'+(hints.length?' Safe category: '+hints.join(' / '):''));
  let link;
  try{link=new URL(body.checkoutUrl);}catch{throw new SandboxCheckError('Invalid test Checkout response.');}
  check(link.origin==='https://checkout.stripe.com'&&!link.username&&!link.password&&/^\/(?:c|g)\/pay\/cs_test_[A-Za-z0-9_]+$/.test(link.pathname)&&link.search==='','The Worker did not return a Stripe test Checkout link.');
  return {checkoutUrl:link.href,interval,subtotalCents:body.subtotalCents};
 }finally{
  await query('DELETE FROM sessions WHERE token_hash=? AND user_id=?',[hash,accountId]);
 }
}

async function main(){
 const [command,interval,destination,confirm,extra]=process.argv.slice(2);
 check(command==='checkout'&&destination&&confirm===worker&&!extra,'Usage: node scripts/test-subscription-sandbox.mjs checkout month|year NEW_PRIVATE_FILE studiosb6l-artists-api-sandbox');
 // Refuse to overwrite any existing file; the checkout capability is never printed.
 const result=await makeSandboxCheckout({interval,apiToken:process.env.CLOUDFLARE_API_TOKEN,scenario:process.env.B6L_SANDBOX_SCENARIO});
 await writeFile(destination,result.checkoutUrl+'\n',{flag:'wx',mode:0o600});
 console.log('Authenticated Stripe test Checkout link written to the private file. No payment attempted.');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 main().catch(error=>{
  console.error(error instanceof SandboxCheckError?error.message:'Sandbox operator check failed. No credentials or response body printed.');
  process.exitCode=1;
 });
}
