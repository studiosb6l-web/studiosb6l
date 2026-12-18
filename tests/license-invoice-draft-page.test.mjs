import test from 'node:test';
import assert from 'node:assert/strict';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {ownerPortal} from '../cloudflare/owner-portal.mjs';
import {ownerLicenseInvoiceDraftRoute,LICENSE_INVOICE_DRAFT_PATH} from '../cloudflare/license-invoice-draft-page.mjs';
const request = (options={}, origin=ACCOUNT_ORIGIN) => new Request(origin+LICENSE_INVOICE_DRAFT_PATH,options);
const enabled={OWNER_ADMIN_ENABLED:'true'};
const owner={verified:true,mfaVerified:true,role:'owner',expiresAt:Date.now()+10000};
const unmfa={...owner,mfaVerified:false}, member={...owner,role:'artist'}, expired={...owner,expiresAt:Date.now()-1};
const get=s=>async()=>s;
test('owner draft render is denied before auth on bad origin, method, STOP or preview', async()=>{
  const shouldNotRead=()=>assert.fail('Session not expected');
  for(const [req, env, status] of [
    [request({headers:{Origin:'https://example.test'}}),enabled,403],
    [request({},'https://example.test'),enabled,403],
    [request({headers:{'Sec-Fetch-Site':'cross-site'}}),enabled,403],
    [request({method:'POST'}),enabled,405],
    [request(),{},503],
    [request(),{...enabled,STOP_SERVICE:'true'},503],
    [request(),{...enabled,PREVIEW_ISOLATED:'true'},503]
  ]) assert.equal((await ownerLicenseInvoiceDraftRoute(req,env,shouldNotRead)).status,status);
});
test('protected by verified unexpired MFA owner session and never returns another user draft', async()=>{
  for(const s of [null,unmfa,member,expired]){
    const response=await ownerLicenseInvoiceDraftRoute(request(),enabled,get(s));
    assert.equal(response.status,303);
    assert.equal(response.headers.get('Location'),'/administracao/');
    assert.equal(await response.text(),'');
  }
  const response=await ownerLicenseInvoiceDraftRoute(request(),enabled,get(owner));
  assert.equal(response.status,200);
  assert.match(response.headers.get('Cache-Control'),/no-store/);
  const csp=response.headers.get('Content-Security-Policy');
  assert.match(csp,/connect-src 'none'; form-action 'none'; frame-ancestors 'none'/);
  assert.doesNotMatch(csp,/unsafe-inline|unsafe-eval/);
  const html=await response.text();
  const nonce=csp.match(/script-src 'nonce-([^']+)'/)[1];
  assert.ok(html.includes('<script nonce="'+nonce+'">'));
  assert.ok(html.includes('<style nonce="'+nonce+'">'));
  assert.match(html,/Emitir fatura e licença/);
  assert.match(html,/emissão desativada/i);
  assert.doesNotMatch(html,/\/api\/admin\/finance\/license-invoice-test|api\.stripe\.com/);
  assert.match(html,/Gerar os dois links/);
  assert.match(html,/id="releasePay" type="button" disabled/);
  assert.match(html,/id="sendContract" disabled/);
  assert.match(html,/Não produz ligações utilizáveis/);
  assert.doesNotMatch(html,/href="https?:|<form[^>]+action=/);

});
test('owner shell links the draft only inside the post-authentication UI section',async()=>{
  const html=await ownerPortal(enabled).text();
  const shown=html.indexOf('id="connected" class="panel" hidden');
  const draft=html.indexOf('href="'+LICENSE_INVOICE_DRAFT_PATH+'"');
  assert.ok(shown>=0&&draft>shown&&draft<html.indexOf('Terminar sessão',shown));
});
