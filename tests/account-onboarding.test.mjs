import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../conta/index.html',import.meta.url),'utf8');
const source=readFileSync(new URL('../assets/account-onboarding.js',import.meta.url),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
async function page({hash='',search='',areas=[],reply=()=>Response.json({success:true,registrationEnabled:true})}={}){
 const nodes=new Map(),calls=[],historyCalls=[],navigations=[];
 function node(id){if(!nodes.has(id))nodes.set(id,{id,hidden:['registration-panel','verification-panel','verification-recovery','admission-checkout','after-checkout','retry-registration'].includes(id),disabled:false,value:'',checked:false,textContent:'',events:{},open:false,showModal(){this.open=true;},close(){this.open=false;},removeAttribute(name){delete this[name];},setCustomValidity(message){this.validationMessage=message;},reportValidity(){return id!=='registration-form'||!node('register-email').validationMessage&&!node('register-password-confirmation').validationMessage;},focus(){this.focused=true;},addEventListener(event,fn){this.events[event]=fn;},querySelector(){return node(id+'-button');}});return nodes.get(id);}
 const context={window:{addEventListener(){}},document:{getElementById:node},location:{hash,pathname:'/conta/',search,replace(url){navigations.push(url);}},history:{replaceState(...args){historyCalls.push(args);}},URL,URLSearchParams,fetch:async(url,options)=>{calls.push({path:new URL(url).pathname,options});return reply(new URL(url).pathname,options);}};
 if(areas.length){const role=node('register-role');role.options=areas.map(([area,value])=>({dataset:{area},value,selected:false}));Object.defineProperty(role,'selectedOptions',{get:()=>role.options.filter(o=>o.selected)});}
 vm.runInNewContext(source,context);await flush();
 return{node,calls,historyCalls,navigations,click:async id=>{const button=node(id);await button.events.click({target:button});await flush();}};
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
test('signup requests password confirmation immediately after the password and labels the email action',()=>{
 const form=html.match(/<form id="registration-form"[^>]*>[\s\S]*?<\/form>/)?.[0];
 assert.ok(form);
 assert.match(form,/<input id="register-password"[^>]* required><label for="register-password-confirmation">Confirm password<\/label><input id="register-password-confirmation" type="password"[^>]* required>/);
 assert.match(form,/<button type="submit"[^>]*>Send confirmation email<\/button>/);
});

test('mismatched passwords prevent Visitor and professional requests, including after the fee dialog',async()=>{
 const p=await page();
 const form=p.node('registration-form'),role=p.node('register-role'),password=p.node('register-password'),confirmation=p.node('register-password-confirmation'),dialog=p.node('admission-dialog');
 const submit=()=>form.events.submit({preventDefault(){}});
 password.value='first password for test';confirmation.value='another password for test';
 for(const roleName of ['visitor','artist']){
  role.value=roleName;
  await submit();
  assert.match(confirmation.validationMessage,/não coincidem/);
  assert.equal(p.calls.length,1);
  assert.equal(dialog.open,false);
 }
 confirmation.value=password.value;confirmation.events.input();
 assert.equal(confirmation.validationMessage,'');
 await submit();
 assert.equal(dialog.open,true);
 confirmation.value='changed while dialog is open';
 await p.click('admission-continue');
 assert.equal(p.calls.length,1);
 assert.match(confirmation.validationMessage,/não coincidem/);
});

test('signup flags the exact Gmail typo before requesting registration and does not change the email',async()=>{
 const p=await page(),form=p.node('registration-form'),email=p.node('register-email'),role=p.node('register-role');
 const submit=()=>form.events.submit({preventDefault(){}});
 const typo=' fixture@GMAIL.COMI ';
 p.node('register-password').value=p.node('register-password-confirmation').value='Valid test password';
 for(const roleName of ['visitor','artist']){
  role.value=roleName;email.value=typo;await submit();
  assert.equal(p.calls.length,1);
  assert.equal(p.node('admission-dialog').open,false);
  assert.equal(email.value,typo);
  assert.match(email.validationMessage,/querias escrever @gmail\.com/);
 }
 for(const address of ['fixture@gmail.com','fixture@example.comi']){
  role.value='visitor';email.value=address;email.events.input();
  p.node('register-password').value=p.node('register-password-confirmation').value='Valid test password';
  await submit();
  assert.equal(JSON.parse(p.calls.at(-1).options.body).email,address);
 }
 assert.equal(p.calls.length,3);
});

test('registration submits consent and selected role and clears password after submission',async()=>{
 const p=await page({reply:path=>Response.json(path==='/api/auth/status'?{success:true,registrationEnabled:true}:{success:true,message:'Consulta o teu email.'},{status:path==='/api/auth/status'?200:202})});p.node('register-email').value=' fixture@invalid.example ';p.node('register-password').value=p.node('register-password-confirmation').value='Example password for offline test';p.node('register-role').value='artist';p.node('register-consent').checked=true;
 await p.node('registration-form').events.submit({preventDefault(){},target:p.node('registration-form')});assert.equal(p.node('admission-dialog').open,true);assert.equal(p.calls.length,1);await p.click('admission-continue');const sent=JSON.parse(p.calls.at(-1).options.body);assert.equal(sent.email,'fixture@invalid.example');assert.equal(sent.acceptTerms,true);assert.equal(sent.role,'artist');assert.equal(p.node('register-password').value,'');assert.equal(p.node('register-password-confirmation').value,'');assert.equal(Object.hasOwn(sent,'passwordConfirmation'),false);assert.match(p.node('registration-status').textContent,/caixa de entrada.*ligação de confirmação.*spam e correio não solicitado/);assert.equal(p.node('admission-checkout').hidden,true);assert.equal(p.node('registration-form-button').disabled,false);
});
test('free VISITOR confirmation exposes login and never payment steps',async()=>{
 const p=await page({hash:'#verify='+'a'.repeat(43),reply:()=>Response.json({success:true,visitorActive:true,amount:0})});await p.click('verify-email');assert.equal(p.node('visitor-login').hidden,false);assert.equal(p.node('admission-checkout').hidden,true);assert.equal(p.node('after-checkout').hidden,true);assert.match(p.node('verification-status').textContent,/gratuita está ativa/);
});

test('changing category after entering through an actor link submits the selected professional area',async()=>{
 let payload;
 const p=await page({search:'?area=actor',areas:[['actor','artist'],['school','company']],reply:(path,options)=>{if(path==='/api/auth/status')return Response.json({success:true,registrationEnabled:true});payload=JSON.parse(options.body);return Response.json({success:true},{status:202});}});
 const role=p.node('register-role');assert.equal(role.selectedOptions[0].dataset.area,'actor');
 role.options.forEach(o=>o.selected=o.dataset.area==='school');role.value='company';
 p.node('register-email').value='fixture@invalid.example';p.node('register-password').value=p.node('register-password-confirmation').value='Example password for offline test';p.node('register-consent').checked=true;
 await p.node('registration-form').events.submit({preventDefault(){},target:p.node('registration-form')});assert.equal(p.node('admission-dialog').open,true);assert.equal(p.calls.length,1);await p.click('admission-continue');
 assert.equal(payload.role,'company');assert.equal(payload.area,'school');
});

test('historical registration dialog does not advertise an admission fee or create a checkout',()=>{
 const dialog=html.match(/<dialog id="admission-dialog"[^>]*>[\s\S]*?<\/dialog>/)?.[0];
 assert.ok(dialog);assert.doesNotMatch(dialog,/€\s*2[.,]99|2[.,]99\s*€/);
 assert.match(dialog,/Registration does not start a subscription/);
 assert.match(dialog,/Continue as a free VISITOR/);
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

test('account locale defaults to English and persists manual Portuguese and English choices',()=>{
 const script=html.match(/<script id="account-i18n">([\s\S]*?)<\/script>/)[1];
 assert.match(html,/<html lang="en">/);
 function boot(search='',saved=null){
  const values=new Map(saved?[['b6l-language-manual',saved]]:[]), handlers={};
  const localeSwitch={addEventListener:(event,fn)=>{handlers[event]=fn;}};
  const plan={hidden:true}, summary={};
  const label={nodeValue:'Account access',parentElement:{closest:()=>false}};
  const document={documentElement:{},title:'Sign in and register | STUDIOSB6L',body:{},
   getElementById:id=>({'account-language':localeSwitch,'selected-membership':plan,'selected-membership-summary':summary})[id],
   querySelector:()=>null, createTreeWalker:()=>{let done=false;return{nextNode:()=>{if(done)return null;done=true;return label;}};}};
  const location=new URL('https://www.studiosb6l.com/conta/'+search);
  const localStorage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  const history={state:null,replaceState:(_state,_title,url)=>{location.href=url;}};
  const window={};
  vm.runInNewContext(script,{document,NodeFilter:{SHOW_TEXT:4},location,localStorage,history,window,URL,URLSearchParams});
  return {document,location,values,summary,label,window,select(language){localeSwitch.value=language;handlers.change();}};
 }
 const page=boot('?plan=MASTER_PRO&period=monthly#registration-panel');
 assert.equal(page.document.documentElement.lang,'en');
 assert.match(page.summary.textContent,/INTERMEDIATE.*month/);
 page.select('pt');
 assert.equal(page.document.documentElement.lang,'pt');
 assert.equal(page.document.title,'Entrar e Registar | STUDIOSB6L');
 assert.equal(page.window.b6lAccountText('A enviar confirmação…'),'A enviar confirmação…');
 assert.equal(page.window.b6lAccountText('Send confirmation email'),'Enviar email de confirmação');
 assert.match(page.summary.textContent,/INTERMÉDIO.*mês/);
 assert.equal(page.label.nodeValue,'Acesso à conta');
 assert.equal(page.location.hash,'#registration-panel');
 assert.equal(page.location.searchParams.get('plan'),'MASTER_PRO');
 assert.equal(page.values.get('b6l-language-manual'),'pt');
 assert.equal(boot('',page.values.get('b6l-language-manual')).document.documentElement.lang,'pt');
 page.select('en');
 assert.notEqual(page.window.b6lAccountText('A enviar confirmação…'),'A enviar confirmação…');
 assert.equal(page.values.get('b6l-language-manual'),'en');
 assert.equal(boot('?lang=en','pt').document.documentElement.lang,'en');
 assert.equal(boot('', 'ja').document.documentElement.lang,'en');
});

test('free professional confirmation opens the professional portal without a payment link',async()=>{
 const token='a'.repeat(43);
 const p=await page({hash:'#verify='+token,search:'?area=composer',reply:()=>Response.json({success:true,emailVerified:true,professionalActive:true,amount:0})});
 await p.click('verify-email');
 assert.equal(p.node('professional-login').hidden,false);
 assert.equal(p.node('professional-login').href,'https://studiosb6l-artists-api.studiosb6l.workers.dev/conta/?area=composer');
 assert.equal(p.node('admission-checkout').hidden,true);
 assert.equal(p.node('after-checkout').hidden,true);
});

test('confirmed VISITOR email in Mesa flow forwards to the fixed account sign-in',async()=>{
 const search='?tipo=visitor&flow=mesa-trial';
 const p=await page({hash:'#verify='+'a'.repeat(43),search,reply:()=>Response.json({success:true,visitorActive:true,amount:0})});
 assert.equal(p.historyCalls[0][2],'/conta/'+search);
 assert.deepEqual(p.navigations,[]);
 await p.click('verify-email');
 assert.deepEqual(p.navigations,['https://studiosb6l-artists-api.studiosb6l.workers.dev/conta/?flow=mesa-trial']);
 assert.equal(p.node('admission-checkout').hidden,true);
});
test('Mesa continuation travels only with a VISITOR signup',async()=>{
 const p=await page({search:'?tipo=visitor&flow=mesa-trial',reply:path=>Response.json(path==='/api/auth/status'?{success:true,visitorRegistrationEnabled:true}:{success:true})});
 const form=p.node('registration-form');
 p.node('register-email').value='fixture@invalid.example';
 p.node('register-password').value=p.node('register-password-confirmation').value='Example password for offline test';
 p.node('register-consent').checked=true;
 await form.events.submit({preventDefault(){},target:form});
 const request=p.calls.find(c=>c.path==='/api/auth/register');
 assert.equal(JSON.parse(request.options.body).continuation,'mesa-trial');
 assert.equal(JSON.parse(request.options.body).role,'visitor');
});

test('account offers non-JavaScript VISITOR guidance and persistent support if the form script fails',()=>{
 const status=html.match(/<p id="registration-readiness"[^>]*>([^<]*)<\/p>/)?.[1];
 assert.match(status,/If the form does not load/);
 assert.match(html,/<a id="visitor-registration-support" href="mailto:studiosb6l@gmail\.com\?subject=VISITOR%20registration%20support">/);
 const noscript=html.match(/<noscript>(.*?)<\/noscript>/s)?.[1];
 assert.match(noscript,/<p lang="pt">.*contacta o apoio ao registo/s);
 assert.match(noscript,/<p lang="en">.*registration support/s);
 assert.match(noscript,/Online registration requires JavaScript/);
});
