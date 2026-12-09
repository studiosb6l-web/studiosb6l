import test from 'node:test';
import assert from 'node:assert/strict';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {customerRecoveryPage,customerSecurityPage} from '../cloudflare/customer-security-page.mjs';
import {accountPortal} from '../cloudflare/account-portal.mjs';

test('customer recovery hides unavailable controls and, when ready, gives a no-store page without phone or third-party resources',async()=>{
 const q=new Request(ACCOUNT_ORIGIN+'/conta/recuperar/');
 const disabled=await customerRecoveryPage(q,{}).text();
 assert.doesNotMatch(disabled,/id="start"|id="redeem"/);
 const response=customerRecoveryPage(q,{CUSTOMER_RECOVERY_ENABLED:'true'});
 assert.equal(response.headers.get('Cache-Control'),'no-store');
 assert.equal(response.headers.get('Referrer-Policy'),'no-referrer');
 assert.match(response.headers.get('Content-Security-Policy'),/connect-src 'self'; frame-ancestors 'none'; form-action 'none'/);
 const html=await response.text();
 assert.match(html,/autocomplete="email"/);
 assert.match(html,/history\.replaceState/);
 assert.doesNotMatch(html,/type="tel"|(?:src|href)="https:\/\//);
 assert.equal(customerRecoveryPage(new Request('https://elsewhere.test/conta/recuperar/')).status,404);
});
test('account panel links to manual email-change review, and exposes recovery only when enabled',async()=>{
 const sec=await customerSecurityPage(new Request(ACCOUNT_ORIGIN+'/conta/seguranca/')).text();
 assert.match(sec,/não é aplicada automaticamente/);
 assert.match(sec,/href="\/ajuda\/"/);
 assert.doesNotMatch(sec,/type="password"|type="tel"/);
 const accountOff=await accountPortal({RUNTIME_READY:true,PROFESSIONAL_PROFILES_ENABLED:true}).text();
 assert.doesNotMatch(accountOff,/href="\/conta\/recuperar\/"/);
 assert.match(accountOff,/href="\/conta\/seguranca\/"/);
 const accountOn=await accountPortal({RUNTIME_READY:true,CUSTOMER_RECOVERY_ENABLED:'true'}).text();
 assert.match(accountOn,/href="\/conta\/recuperar\/"/);
});

test('Worker serves the dedicated security pages and keeps recovery and email changes closed by default',async()=>{
 const {default:worker}=await import('../cloudflare/artists-api-entry.mjs');
 for(const path of ['/conta/seguranca/','/conta/recuperar/']){
  const res=await worker.fetch(new Request(ACCOUNT_ORIGIN+path),{});
  assert.equal(res.status,200);
 }
 const req=path=>new Request(ACCOUNT_ORIGIN+path,{method:'POST',headers:{Origin:ACCOUNT_ORIGIN,'Content-Type':'application/json'},body:'{}'});
 assert.equal((await worker.fetch(req('/api/auth/recovery/start'),{})).status,503);
 assert.equal((await worker.fetch(req('/api/auth/change-email'),{})).status,404);
 assert.equal((await worker.fetch(req('/api/auth/update-email'),{})).status,404);
});
