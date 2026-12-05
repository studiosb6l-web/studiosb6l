import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {accountPortal} from '../cloudflare/account-portal.mjs';
import {SUBSCRIPTION_ACCOUNT_PATH,subscriptionAccountApi} from '../cloudflare/subscription-account-api.mjs';

const request = new Request(ACCOUNT_ORIGIN+SUBSCRIPTION_ACCOUNT_PATH);
const account = {userId:'fixture-account',role:'artist',verified:true,expiresAt:Date.now()+60000};

test('production account opens only its own verified Managed Payments invoice',async()=>{
  const sql = new DatabaseSync(':memory:');
  try {
    sql.exec(`CREATE TABLE accounts(id TEXT PRIMARY KEY,verified INTEGER,disabled INTEGER);
      CREATE TABLE account_onboarding(account_id TEXT,email_verified_at INTEGER,paid_at INTEGER,revoked_at INTEGER);
      CREATE TABLE payhip_admission_payments(account_id TEXT,revoked_at INTEGER);
      INSERT INTO accounts VALUES('fixture-account',1,0),('different-account',1,0);
      INSERT INTO account_onboarding VALUES('fixture-account',1,2,NULL);
      INSERT INTO payhip_admission_payments VALUES('fixture-account',NULL);`);
    sql.exec(readFileSync('cloudflare/paid-subscription-schema.sql','utf8'));
    sql.prepare("INSERT INTO paid_subscription_entitlements VALUES('fixture-account','sub_own','PRO_BUSINESS',1,?,NULL)").run(Date.now()+60000);
    const DB = {prepare(query){return {bind(...params){return {first:async()=>sql.prepare(query).get(...params)}}}}};
    const env = {DB,PAID_SUBSCRIPTIONS_VERIFIED:'true',STRIPE_SUBSCRIPTIONS_LIVE_KEY:'rk_live_Fixture'};
    const subscription = {object:'subscription',id:'sub_own',livemode:true,customer:'cus_own',metadata:{flow:'b6l-subscription',account_id:account.userId}};
    const invoice = {object:'invoice',livemode:true,issuer:{type:'stripe'},status:'paid',currency:'eur',amount_paid:1499,
      number:'TESTINV-0001',hosted_invoice_url:'https://invoice.stripe.com/i/fixture',customer:'cus_own',
      parent:{type:'subscription_details',subscription_details:{subscription:'sub_own'}}};
    let calls=0;
    const deps = {resolveSession:async()=>account,checkAuthRate:async()=>null,createStripe:()=>({
      subscriptions:{retrieve:async id=>{calls++;assert.equal(id,subscription.id);return subscription;}},
      invoices:{list:async ({subscription:id})=>{assert.equal(id,subscription.id);return {data:[invoice]};}}
    })};
    const run = (options=deps,settings=env)=>subscriptionAccountApi(request,settings,options);
    assert.equal((await run(deps,{...env,STRIPE_SUBSCRIPTIONS_LIVE_KEY:'rk_test_Fixture'})).status,503);
    assert.equal((await run({...deps,resolveSession:async()=>null})).status,401);
    const guest = await run({...deps,resolveSession:async()=>({...account,userId:'different-account'})});
    assert.deepEqual(await guest.json(),{success:true,membership:null,invoice:null});
    assert.equal(calls,0);
    const own = await run();
    assert.equal(own.headers.get('Cache-Control'),'private, no-store');
    const data = await own.json();
    assert.equal(data.membership.plan,'PRO_BUSINESS');
    assert.deepEqual(data.invoice,{number:invoice.number,amountCents:1499,currency:'EUR',url:invoice.hosted_invoice_url});
    invoice.issuer.type='self';
    assert.equal((await (await run()).json()).invoice,null);
    invoice.issuer.type='stripe';
    subscription.metadata.account_id='different-account';
    assert.equal((await (await run()).json()).invoice,null);
    subscription.metadata.account_id=account.userId;
    sql.exec("UPDATE paid_subscription_entitlements SET revoked_at=2 WHERE account_id='fixture-account'");
    const ended = await (await run()).json();
    assert.equal(ended.membership,null);
    assert.equal(ended.invoice.number,invoice.number);
  } finally {sql.close();}
});

test('the private account adds the same-origin billing panel only when enabled',async()=>{
  const disabled = await accountPortal({RUNTIME_READY:true}).text();
  assert.doesNotMatch(disabled,/subscriptionAccount/);
  const enabled = accountPortal({RUNTIME_READY:true,PAID_SUBSCRIPTIONS_VERIFIED:'true'});
  const text = await enabled.text();
  assert.match(text,/id="subscriptionAccount"/);
  assert.match(text,/\/api\/billing\/stripe\/subscription\/account/);
  const nonce = text.match(/<script nonce="([a-f0-9]+)"/)?.[1];
  assert(nonce);
  assert(enabled.headers.get('Content-Security-Policy').includes("'nonce-"+nonce+"'"));
});
