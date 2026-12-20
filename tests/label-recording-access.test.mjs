import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {resolveLabelRecordingAccess} from '../cloudflare/label-recording-access.mjs';
import {hashSessionToken, SESSION_COOKIE} from '../cloudflare/session-tokens.mjs';

const token = 'a'.repeat(43), id = 'label-fixture';

async function fixture(t) {
  const d = new DatabaseSync(':memory:');
  t.after(() => d.close());
  d.exec(`
    CREATE TABLE sessions(token_hash, user_id, role, verified, mfa_verified, disabled, expires_at);
    CREATE TABLE accounts(id, verified, disabled, role);
    CREATE TABLE account_onboarding(account_id, email_verified_at, paid_at, revoked_at);
    CREATE TABLE payhip_admission_payments(account_id, revoked_at);
    CREATE TABLE paid_subscription_entitlements(account_id, plan, verified_at, paid_until, revoked_at);
    CREATE TABLE ambassador_invites(id, redeemed_by, redeemed_at, revoked_at);
    CREATE TABLE ambassador_grants(account_id, invite_id, revoked_at);
  `);
  const now = Date.now();
  d.prepare("INSERT INTO sessions VALUES (?, ?, 'artist', 1, 0, 0, ?)").run(await hashSessionToken(token),id,now+60000);
  d.prepare("INSERT INTO accounts VALUES (?, 1, 0, 'artist')").run(id);
  d.prepare('INSERT INTO account_onboarding VALUES (?, ?, ?, NULL)').run(id,now,now);
  d.prepare('INSERT INTO payhip_admission_payments VALUES (?, NULL)').run(id);
  d.prepare("INSERT INTO paid_subscription_entitlements VALUES (?, 'PRO_BUSINESS', ?, ?, NULL)").run(id,now,now+50000);
  const env = {
    LABEL_RECORDING_GATE_ENABLED:'true', PAID_SUBSCRIPTIONS_VERIFIED:'true',
    AMBASSADOR_ENABLED:'true', STOP_SERVICE:'false',
    DB:{prepare(q) {
      // The gate must be read only, including admission, quota and grants.
      assert.match(q,/^SELECT /i);
      return {bind:(...args)=>({first:async()=>d.prepare(q).get(...args)})};
    }},
  };
  const makeRequest = ({cookie=token, origin='https://www.studiosb6l.com', body}={}) => new Request('https://studiosb6l-artists-api.studiosb6l.workers.dev/api/private-label', {
    method:'POST', headers:{Origin:origin,...(cookie?{Cookie:SESSION_COOKIE+'='+cookie}:{})}, body
  });
  return {d,env,makeRequest, access:o=>resolveLabelRecordingAccess(makeRequest(o), env)};
}

test('verified active Business account receives only its trusted account ID', async t=>{
  const f=await fixture(t);
  assert.equal(await f.access({body:JSON.stringify({accountId:'untrusted',plan:'PRO'})}),id);
});

test('default, emergency, preview or unavailable readiness flags fail without a database read', async t=>{
  const f=await fixture(t);
  for (const flags of [
    {LABEL_RECORDING_GATE_ENABLED:undefined}, {STOP_SERVICE:'true'}, {STOP_SERVICE:undefined},
    {PREVIEW_ISOLATED:'true'}, {AMBASSADOR_ENABLED:'false'}, {PAID_SUBSCRIPTIONS_VERIFIED:undefined}
  ]) {
    let calls=0;
    assert.equal(await resolveLabelRecordingAccess(f.makeRequest(),{
      ...f.env,...flags,DB:{prepare(){calls++;throw Error('must not inspect DB');}}
    }),null);
    assert.equal(calls,0);
  }
  assert.equal(await resolveLabelRecordingAccess(f.makeRequest(),{...f.env,DB:undefined}),null);
});

test('missing/malformed cookie, wrong POST origin, stale and downgraded sessions deny', async t=>{
  const f=await fixture(t);
  assert.equal(await f.access({cookie:''}),null);
  assert.equal(await f.access({cookie:'malformed'}),null);
  assert.equal(await f.access({origin:'https://example.com'}),null);
  f.d.exec("UPDATE sessions SET role='visitor'");
  assert.equal(await f.access(),null);
  f.d.exec("UPDATE sessions SET role='owner', mfa_verified=0");
  assert.equal(await f.access(),null);
  f.d.exec("UPDATE sessions SET role='artist', expires_at=1");
  assert.equal(await f.access(),null);
});

test('Pro, revoked/expired Business, missing onboarding and invalid status deny', async t=>{
  const f=await fixture(t);
  f.d.exec("UPDATE paid_subscription_entitlements SET plan='PRO'");
  assert.equal(await f.access({body:'{"plan":"PRO_BUSINESS"}'}),null);
  f.d.exec("UPDATE paid_subscription_entitlements SET plan='PRO_BUSINESS', revoked_at=1");
  assert.equal(await f.access(),null);
  f.d.exec("UPDATE paid_subscription_entitlements SET revoked_at=NULL, paid_until=1");
  assert.equal(await f.access(),null);
  f.d.prepare('UPDATE paid_subscription_entitlements SET paid_until=?').run(Date.now()+30000);
  f.d.exec('UPDATE accounts SET disabled=1');
  assert.equal(await f.access(),null);
  f.d.exec('UPDATE accounts SET disabled=0; DELETE FROM payhip_admission_payments');
  assert.equal(await f.access(),null);
});

test('active paid ambassador denies; revoked grant permits current Business', async t=>{
  const f=await fixture(t);
  f.d.prepare("INSERT INTO ambassador_invites VALUES ('i', ?, 1, NULL)").run(id);
  f.d.prepare("INSERT INTO ambassador_grants VALUES (?, 'i', NULL)").run(id);
  assert.equal(await f.access({body:'{"ambassadorActive":false}'}),null);
  f.d.exec('UPDATE ambassador_grants SET revoked_at=1');
  assert.equal(await f.access(),id);
});

test('missing ambassador table and membership schema cannot act as absent grants', async t=>{
  const f=await fixture(t);
  f.d.exec('DROP TABLE ambassador_grants');
  assert.equal(await f.access(),null);
  f.d.exec('DROP TABLE paid_subscription_entitlements');
  assert.equal(await f.access(),null);
});
