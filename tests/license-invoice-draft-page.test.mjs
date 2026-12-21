import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {draftMarkup,draftScript} from '../cloudflare/license-invoice-draft-form.mjs';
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
  assert.match(html,/Preparar proposta \(simulação\)/);
  assert.match(html,/id="releasePay" type="button" disabled/);
  assert.match(html,/id="sendContract" disabled/);
  assert.match(html,/Não gera uma fatura, não abre um banco/);
  assert.match(html,/id="recordInvoice" type="button" disabled/);
  assert.doesNotMatch(html,/\bIBAN\b|\/pagamento\/|name="(address|buyerTax|email|client)"|https?:\/\/(?:payhip|checkout\.stripe)\b/i);
  assert.doesNotMatch(html,/href="https?:|<form[^>]+action=/);

});
test('owner shell links the draft only inside the post-authentication UI section',async()=>{
  const html=await ownerPortal(enabled).text();
  const shown=html.indexOf('id="connected" class="panel" hidden');
  const draft=html.indexOf('href="'+LICENSE_INVOICE_DRAFT_PATH+'"');
  assert.ok(shown>=0&&draft>shown&&draft<html.indexOf('Terminar sessão',shown));
});

function simulateDraft(){
 const nodes=new Map();
 function element(id){
  if(!nodes.has(id))nodes.set(id,{textContent:'',value:'',checked:false,disabled:false,hidden:false,
   focus(){},scrollIntoView(){},select(){},children:[],append(...rows){this.children.push(...rows);},
   replaceChildren(){this.children=[];},setCustomValidity(){}});
  return nodes.get(id);
 }
 for(const match of draftMarkup.matchAll(/<[^<>]+ id="([^"]+)"[^<>]*>/g)){
  const [tag,id]=match, el=element(id);el.hidden=/\shidden(?:\s|>)/.test(tag);el.disabled=/\sdisabled(?:\s|>)/.test(tag);
 }
 const fields=new Proxy({lyrics:[element('lyric')],publicDomain:[element('publicDomain')],
   kind:Object.assign(element('kind'),{options:[{text:'Venda de licença'}],selectedIndex:0})},
   {get(target,key){return key in target?target[key]:element('field-'+key);}});
 fields.kind.value='Licenciamento musical';
 const callbacks=new Map(), form=Object.assign(element('form'),{elements:fields,
   addEventListener(event,cb){callbacks.set(event,cb);},reportValidity(){return true;},
   querySelector(x){return element(x);},querySelectorAll(){return[];}});
 const document={getElementById:element,querySelector(q){return q==='form'?form:element(q.slice(1));},
   createElement(tag){return {tag,textContent:''};}};
 const prohibited=()=>assert.fail('External action not allowed in draft');
 vm.runInNewContext(draftScript,{document,fetch:prohibited,XMLHttpRequest:prohibited,
   localStorage:{setItem:prohibited},navigator:{sendBeacon:prohibited}});
 const call=id=>element(id).onclick?.();
 const runProposal=()=>{
  call('example');fields.lyrics.value='Letra 100% minha';
  callbacks.get('submit')({preventDefault(){}});
 };
 return{q:element,runProposal,call};
}
test('manual transfer simulation stays locked until acceptance, external invoice and fully verified receipt',()=>{
 const {q,runProposal,call}=simulateDraft();
 const status=()=>q('stage').textContent;
 runProposal();
 assert.equal(status(),'A aguardar aceitação');
 for(const id of ['recordInvoice','releasePay','pay','previewContract','sendContract'])call(id);
 assert.equal(status(),'A aguardar aceitação');
 assert.match(q('shareOffer').textContent,/^studiosb6l\.example\/proposta\/demo-v1$/);
 q('readTerms').checked=true;q('readTerms').onchange();call('accept');
 assert.match(status(),/Aceite/);
 call('releasePay');assert.equal(q('transfer').hidden,true);
 call('recordInvoice');assert.match(status(),/Fatura fiscal externa/);
 call('releasePay');assert.equal(q('transfer').hidden,false);
 assert.equal(q('pay').disabled,true);
 assert.match(q('shareText').value,/única transferência/);
 assert.doesNotMatch(q('shareText').value,/https?:|IBAN|checkout/i);
 q('transferEvidence').checked=true;
 for(const invalid of ['199,99','200,001','2e2','200,01']){
  q('received').value=invalid;q('received').oninput();assert.equal(q('pay').disabled,true);
  call('pay');assert.equal(q('delivery').hidden,true);
 }
 q('received').value='200.00';q('transferEvidence').checked=false;
 q('received').oninput();call('pay');assert.equal(q('delivery').hidden,true);
 q('transferEvidence').checked=true;q('transferEvidence').onchange();
 assert.equal(q('pay').disabled,false);call('pay');
 assert.match(status(),/Pagamento verificado/);assert.equal(q('delivery').hidden,false);
 call('sendContract');assert.match(status(),/Pagamento verificado/);
 call('previewContract');assert.equal(q('contract').hidden,false);
 call('sendContract');assert.match(status(),/Pagamento verificado/);
 q('manualDone').checked=true;q('manualDone').onchange();call('sendContract');
 assert.match(status(),/Envio manual assinalado/);assert.match(q('sent').textContent,/não assinou nem enviou/);
 call('sendContract');assert.match(status(),/Envio manual assinalado/);
});
test('revising a proposal discards the prior acceptance and starts a distinct version',()=>{
 const {q,runProposal,call}=simulateDraft();
 runProposal();q('readTerms').checked=true;call('accept');call('revise');
 runProposal();assert.match(q('shareOffer').textContent,/demo-v2$/);
 assert.equal(q('readTerms').checked,false);
 assert.equal(q('recordInvoice').disabled,true);
 call('recordInvoice');call('releasePay');
 assert.equal(q('transfer').hidden,true);
});
