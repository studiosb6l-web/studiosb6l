import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../conta/index.html',import.meta.url),'utf8');
const source=readFileSync(new URL('../assets/account-onboarding.js',import.meta.url),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
async function page({hash='',search='',areas=[],reply=()=>Response.json({success:true,registrationEnabled:true})}={}){
 const nodes=new Map(),calls=[],historyCalls=[];
 function node(id){if(!nodes.has(id))nodes.set(id,{id,hidden:['registration-panel','verification-panel','verification-recovery','admission-checkout','after-checkout','retry-registration'].includes(id),disabled:false,value:'',checked:false,textContent:'',events:{},open:false,showModal(){this.open=true;},close(){this.open=false;},removeAttribute(name){delete this[name];},reportValidity(){return true;},focus(){this.focused=true;},addEventListener(event,fn){this.events[event]=fn;},querySelector(){return node(id+'-button');}});return nodes.get(id);}
 const context={window:{addEventListener(){}},document:{getElementById:node},location:{hash,pathname:'/conta/',search},history:{replaceState(...args){historyCalls.push(args);}},URL,URLSearchParams,fetch:async(url,options)=>{calls.push({path:new URL(url).pathname,options});return reply(new URL(url).pathname,options);}};
 if(areas.length){const role=node('register-role');role.options=areas.map(([area,value])=>({dataset:{area},value,selected:false}));Object.defineProperty(role,'selectedOptions',{get:()=>role.options.filter(o=>o.selected)});}
 vm.runInNewContext(source,context);await flush();
 return{node,calls,historyCalls,click:async id=>{const button=node(id);await button.events.click({target:button});await flush();}};
}
test('registration readiness visibly distinguishes available, disabled and unreachable service',async()=>{
 const active=await page();assert.equal(active.node('registration-panel').hidden,false);assert.match(active.node('registration-readiness').textContent,/Inscrições disponíveis/);
 const disabled=await page({reply:()=>Response.json({success:true,registrationEnabled:false})});assert.equal(disabled.node('registration-panel').hidden,true);assert.match(disabled.node('registration-readiness').textContent,/temporariamente indisponíveis/);assert.equal(disabled.node('retry-registration').hidden,false);
 const offline=await page({reply:()=>{throw Error('offline');}});assert.equal(offline.node('registration-panel').hidden,true);assert.equal(offline.node('retry-registration').hidden,false);
});
test('readiness retry can restore the form after a temporary failure',async()=>{
 let available=false;const p=await page({reply:()=>Response.json({success:true,registrationEnabled:available})});available=true;await p.click('retry-registration');assert.equal(p.node('registration-panel').hidden,false);assert.equal(p.node('retry-registration').hidden,true);
});
test('confirmation token is removed from URL and only verified checkout exposes payment and return steps',async()=>{
 const token='a'.repeat(43);const p=await page({hash:'#verify='+token,reply:path=>{assert.equal(path,'/api/auth/verify-email');return Response.json({success:true,checkoutUrl:'https://payhip.com/b/fixture',amount:299,currency:'eur'});}});
 assert.equal(p.historyCalls[0][2],'/conta/');assert.equal(p.calls.length,0);assert.equal(p.node('admission-checkout').hidden,true);await p.click('verify-email');assert.equal(p.node('admission-checkout').hidden,false);assert.equal(p.node('admission-checkout').href,'https://payhip.com/b/fixture');assert.equal(p.node('after-checkout').hidden,false);assert.equal(p.node('verify-email').hidden,true);assert.deepEqual(JSON.parse(p.calls[0].options.body),{token});
});
test('expired or used confirmation provides recovery without a payment link',async()=>{
 const p=await page({hash:'#verify='+'a'.repeat(43),reply:()=>Response.json({success:false},{status:400})});await p.click('verify-email');assert.equal(p.node('verification-recovery').hidden,false);assert.equal(p.node('admission-checkout').hidden,true);assert.equal(p.node('after-checkout').hidden,true);assert.match(p.node('verification-status').textContent,/já foi utilizada/);
});
test('wrong checkout host, embedded credentials, unexpected amount and currency never expose payment',async()=>{
 for(const patch of [{checkoutUrl:'https://evil.test/b/fixture'},{checkoutUrl:'https://user:pass@payhip.com/b/fixture'},{checkoutUrl:'https://payhip.com/b/fixture?extra=1'},{amount:300},{currency:'usd'}]){
  const p=await page({hash:'#verify='+'a'.repeat(43),reply:()=>Response.json({success:true,checkoutUrl:'https://payhip.com/b/fixture',amount:299,currency:'eur',...patch})});await p.click('verify-email');assert.equal(p.node('admission-checkout').hidden,true);assert.equal(p.node('after-checkout').hidden,true);assert.equal(p.node('verification-recovery').hidden,false);
 }
});
test('registration submits consent and selected role and clears password after submission',async()=>{
 const p=await page({reply:path=>Response.json(path==='/api/auth/status'?{success:true,registrationEnabled:true}:{success:true,message:'Consulta o teu email.'},{status:path==='/api/auth/status'?200:202})});p.node('register-email').value=' fixture@invalid.example ';p.node('register-password').value='Example password for offline test';p.node('register-role').value='artist';p.node('register-consent').checked=true;
 await p.node('registration-form').events.submit({preventDefault(){},target:p.node('registration-form')});assert.equal(p.node('admission-dialog').open,true);assert.equal(p.calls.length,1);await p.click('admission-continue');const sent=JSON.parse(p.calls.at(-1).options.body);assert.equal(sent.email,'fixture@invalid.example');assert.equal(sent.acceptTerms,true);assert.equal(sent.role,'artist');assert.equal(p.node('register-password').value,'');assert.equal(p.node('admission-checkout').hidden,true);assert.equal(p.node('registration-form-button').disabled,false);
});
test('free VISITOR confirmation exposes login and never payment steps',async()=>{
 const p=await page({hash:'#verify='+'a'.repeat(43),reply:()=>Response.json({success:true,visitorActive:true,amount:0})});await p.click('verify-email');assert.equal(p.node('visitor-login').hidden,false);assert.equal(p.node('admission-checkout').hidden,true);assert.equal(p.node('after-checkout').hidden,true);assert.match(p.node('verification-status').textContent,/gratuita está ativa/);
});

test('changing category after entering through an actor link submits the selected professional area',async()=>{
 let payload;
 const p=await page({search:'?area=actor',areas:[['actor','artist'],['school','company']],reply:(path,options)=>{if(path==='/api/auth/status')return Response.json({success:true,registrationEnabled:true});payload=JSON.parse(options.body);return Response.json({success:true},{status:202});}});
 const role=p.node('register-role');assert.equal(role.selectedOptions[0].dataset.area,'actor');
 role.options.forEach(o=>o.selected=o.dataset.area==='school');role.value='company';
 p.node('register-email').value='fixture@invalid.example';p.node('register-password').value='Example password for offline test';p.node('register-consent').checked=true;
 await p.node('registration-form').events.submit({preventDefault(){},target:p.node('registration-form')});assert.equal(p.node('admission-dialog').open,true);assert.equal(p.calls.length,1);await p.click('admission-continue');
 assert.equal(payload.role,'company');assert.equal(payload.area,'school');
});

test('paid-entry dialog transparently presents a one-off fee without creating a checkout',()=>{
 const dialog=html.match(/<dialog id="admission-dialog"[^>]*>[\s\S]*?<\/dialog>/)?.[0];
 assert.ok(dialog);assert.match(dialog,/2,99 €.*Pagamento único, sem renovação/);
 assert.match(dialog,/Primeiro confirmas o email; só depois podes pagar/);
 assert.match(dialog,/Continuar como VISITOR gratuito/);
 assert.doesNotMatch(dialog,/href=|payhip|type="submit"/i);
});
test('back and free alternative do not send registration or payment, and free submit skips the dialog',async()=>{
 const p=await page({areas:[['musician','artist'],['','visitor']],reply:path=>Response.json(path==='/api/auth/status'?{success:true,registrationEnabled:true,visitorRegistrationEnabled:true}:{success:true,message:'Confirma o email.'})});
 const form=p.node('registration-form'),role=p.node('register-role'),dialog=p.node('admission-dialog');
 const submit=()=>form.events.submit({preventDefault(){},target:form});
 role.value='artist';await submit();
 assert.equal(dialog.open,true);assert.equal(p.node('admission-visitor').hidden,false);
 await p.click('admission-cancel'); assert.equal(dialog.open,false);assert.equal(p.calls.length,1);
 await submit();await p.click('admission-visitor');assert.equal(role.value,'visitor');assert.equal(dialog.open,false);assert.equal(role.focused,true);assert.equal(p.calls.length,1);
 await submit();assert.equal(dialog.open,false);assert.equal(p.calls.length,2);
 assert.equal(JSON.parse(p.calls[1].options.body).role,'visitor');
 assert.equal(p.node('admission-checkout').hidden,true);
});
test('free alternative is not offered if visitor registration is unavailable',async()=>{
 const p=await page({areas:[['musician','artist'],['','visitor']]});
 const form=p.node('registration-form'); p.node('register-role').value='artist';
 await form.events.submit({preventDefault(){},target:form});
 assert.equal(p.node('admission-visitor').hidden,true);
 await p.click('admission-visitor');assert.equal(p.node('register-role').value,'artist');
 assert.equal(p.calls.length,1);
});

test('resume reopens the verified checkout but never asks an active account to pay twice',async()=>{
 let active=false, bad=false;
 const p=await page({reply:(path,opts)=>{
  if(path==='/api/auth/status')return Response.json({success:true,registrationEnabled:true});
  assert.equal(path,'/api/auth/resume-admission');
  assert.deepEqual(Object.keys(JSON.parse(opts.body)).sort(),['email','password']);
  if(active)return Response.json({success:true,admissionActive:true});
  return Response.json({success:true,checkoutUrl:bad?'https://example.com/b/fixture':'https://payhip.com/b/fixture',amount:299,currency:'eur'});
 }});
 p.node('register-email').value='fixture@invalid.example';
 const click=async()=>{p.node('register-password').value='Sample password for test';await p.click('resume-admission');assert.equal(p.node('register-password').value,'');};
 await click();assert.equal(p.node('resume-checkout').href,'https://payhip.com/b/fixture');assert.equal(p.node('resume-login').hidden,true);
 bad=true;await click();assert.equal(p.node('resume-checkout').href,undefined);assert.equal(p.node('resume-result').hidden,true);
 active=true;await click();assert.equal(p.node('resume-login').hidden,false);assert.equal(p.node('resume-checkout').hidden,true);
 assert.match(p.node('registration-status').textContent,/Não voltes a pagar/);
});
