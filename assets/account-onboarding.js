(()=>{'use strict';
const api='https://studiosb6l-artists-api.studiosb6l.workers.dev';
const byId=id=>document.getElementById(id);
const tr=text=>window.b6lAccountText?.(text)??text;
const areaRoles={conductor:'artist',dancer:'artist',choreographer:'artist',dance_school:'company',director:'producer',actor:'artist',orchestra:'artist',musician:'artist',singer:'artist',band:'artist',composer:'artist',producer:'producer',audio_engineer:'producer',mastering:'producer',teacher:'artist',school:'company',conservatory:'company',student:'student',promoter:'promoter',venue:'venue',company:'company'};
const accountQuery=new URLSearchParams(location.search);
const requestedVisitor=accountQuery.get('tipo')==='visitor'||accountQuery.get('plan')==='visitor';
const trialFlow=accountQuery.get('flow')==='stems_trial';
const explicitTrial=trialFlow&&requestedVisitor;
let admissionMode=null;
const freeSignup=()=>admissionMode==='free'||explicitTrial;
const accountOrigin='https://studiosb6l-artists-api.studiosb6l.workers.dev';
const trialLocale=()=>document.documentElement.lang?.toLowerCase().startsWith('pt')?'pt':'en';
const trialText=(pt,en)=>trialLocale()==='pt'?pt:en;
const requestedArea=accountQuery.get('area');
const recovery=byId('verification-recovery');
function applyMode(){
 const free=freeSignup(),legacy=admissionMode==='legacy'&&!free;
 document.documentElement.dataset.admissionMode=legacy?'legacy':free?'free':'checking';
 byId('trial-registration-intro').hidden=!free;
 byId('trial-registration-title').hidden=!free;
 byId('trial-name-row').hidden=!free;
 byId('trial-name').disabled=!free;
 byId('trial-name').required=free;
 byId('registration-general-title').hidden=free;
 byId('registration-general-intro').hidden=!legacy;
 byId('register-role').hidden=free;
 byId('register-role-label').hidden=free;
 byId('resume-admission').hidden=!legacy;
 byId('resume-help').hidden=!legacy;
 if(free){
  byId('register-role').value='visitor';
  byId('trial-name-label').textContent=trialText('Nome','Name');
  byId('trial-registration-title').textContent=trialText('Testar Grátis a Mesa (Sem Cartão)','Try the Stems Desk Free (No Card)');
  byId('trial-registration-intro').textContent=trialText('Cria uma conta gratuita e confirma o email. Depois de iniciares sessão, voltas à Mesa para verificar o teu teste.','Create a free account and confirm your email. Once you sign in, you return to the desk to check your trial.');
 }
 if(free||trialFlow)recovery.href='/conta/?tipo=visitor&flow=stems_trial&lang='+trialLocale()+'#registration-panel';
}
byId('trial-name').addEventListener('input',()=>byId('trial-name').setCustomValidity(''));
new MutationObserver(applyMode).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
if(requestedVisitor)byId('register-role').value='visitor';
if(!explicitTrial&&Object.hasOwn(areaRoles,requestedArea)){byId('register-role').value=areaRoles[requestedArea];for(const option of (byId('register-role').options||[]))option.selected=option.dataset.area===requestedArea;}
// Email links also work when this account page is already open in the same tab.
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#verify='))location.reload();});
let token=location.hash.startsWith('#verify=')?location.hash.slice(8):'';
if(token){history.replaceState(null,'',location.pathname+location.search);byId('verification-panel').hidden=false;byId('registration-availability').hidden=true;}
async function call(path,payload){
 const r=await fetch(api+path,{method:payload?'POST':'GET',mode:'cors',credentials:'omit',cache:'no-store',headers:payload?{'Content-Type':'application/json'}:{},body:payload?JSON.stringify(payload):undefined});
 const d=await r.json().catch(()=>null);
 if(!r.ok||d?.success!==true){const error=Error(r.status===429?tr('Aguarda um minuto antes de tentar novamente.'):r.status===400?tr('Verifica os dados introduzidos e tenta novamente.'):tr('Serviço temporariamente indisponível. Tenta novamente mais tarde.'));error.status=r.status;throw error;}
 return d;
}
async function readiness(){
 const retry=byId('retry-registration'),status=byId('registration-readiness'),verify=byId('verify-email'),verifyStatus=byId('verification-status');
 retry.disabled=true;verify.disabled=true;status.textContent=tr('A verificar a disponibilidade das inscrições…');
 try{
  const d=await call('/api/auth/status');
  admissionMode=d.trialFreeAdmission===true?'free':'legacy';applyMode();
  const visitorOption=[...(byId('register-role').options||[])].find(o=>o.value==='visitor');
  if(visitorOption){visitorOption.disabled=d.visitorRegistrationEnabled!==true;visitorOption.hidden=visitorOption.disabled;}
  const free=freeSignup(),enabled=free||requestedVisitor?d.visitorRegistrationEnabled===true:d.registrationEnabled===true||d.visitorRegistrationEnabled===true;
  byId('registration-panel').hidden=!enabled||!!token;
  status.textContent=enabled?(free?trialText('Registo gratuito disponível. Não é necessário cartão.','Free registration available. No card required.'):tr('Inscrições disponíveis. VISITOR gratuito quando indicado; contas profissionais com entrada única de 2,99 €.')):tr('Novas inscrições temporariamente indisponíveis. Se já tens conta, usa o portal de acesso acima.');
  retry.hidden=enabled;byId('retry-verification').hidden=true;verify.disabled=false;
  if(token)verifyStatus.textContent='';
 }catch{
  admissionMode=null;applyMode();byId('registration-panel').hidden=true;status.textContent=tr('Não foi possível verificar a disponibilidade. Tenta novamente ou contacta o apoio.');retry.hidden=false;
  if(token){verifyStatus.textContent=status.textContent;byId('retry-verification').hidden=false;}
 }
 finally{retry.disabled=false;}
}
// Availability controls the form and fee disclosure; only the server may activate the pilot.
readiness();
byId('retry-registration').addEventListener('click',readiness);
byId('retry-verification').addEventListener('click',readiness);
const registrationForm=byId('registration-form'),roleSelect=byId('register-role'),admissionDialog=byId('admission-dialog');
const registrationEmail=byId('register-email'),registrationPassword=byId('register-password'),registrationConfirmation=byId('register-password-confirmation');
const resetRegistrationPasswords=()=>{
 registrationPassword.value='';registrationConfirmation.value='';registrationConfirmation.setCustomValidity('');
};
for(const field of [registrationPassword,registrationConfirmation]){
 field.addEventListener('input',()=>registrationConfirmation.setCustomValidity(''));
}
registrationEmail.addEventListener('input',()=>registrationEmail.setCustomValidity(''));
function registrationIsValid(){
 if(freeSignup()){const name=byId('trial-name');name.value=name.value.trim().normalize('NFC');name.setCustomValidity(name.value.length>=2&&name.value.length<=120?'':trialText('Indica um nome com 2 a 120 caracteres.','Enter a name between 2 and 120 characters.'));}
 registrationEmail.setCustomValidity(/@gmail\.comi$/i.test(registrationEmail.value.trim())?tr('Confirma o endereço de email: querias escrever @gmail.com em vez de @gmail.comi?'):'');
 registrationConfirmation.setCustomValidity(registrationPassword.value===registrationConfirmation.value?'':tr('As palavras-passe não coincidem. Volta a escrever a mesma palavra-passe nos dois campos.'));
 return registrationForm.reportValidity();
}
const availableVisitorOption=()=>[...(roleSelect.options||[])].find(option=>option.value==='visitor'&&!option.disabled&&!option.hidden);
byId('admission-cancel').addEventListener('click',()=>admissionDialog.close());
byId('admission-visitor').addEventListener('click',()=>{
 if(!availableVisitorOption())return;
 roleSelect.value='visitor';
 admissionDialog.close();
 roleSelect.focus();
});
byId('admission-continue').addEventListener('click',async ()=>{
 if(!admissionDialog.open||freeSignup()||admissionMode!=='legacy')return;
 admissionDialog.close();
 if(roleSelect.value!=='visitor')await submitRegistration();
});
registrationForm.addEventListener('submit',async e=>{
 e.preventDefault();
 if(admissionMode===null||registrationForm.querySelector('button').disabled||!registrationIsValid())return;
 if(freeSignup()||roleSelect.value==='visitor'){await submitRegistration();return;}
 byId('admission-visitor').hidden=!availableVisitorOption();
 if(!admissionDialog.open)admissionDialog.showModal();
});
async function submitRegistration(){
 const button=registrationForm.querySelector('button'),status=byId('registration-status');
 if(button.disabled||!registrationIsValid())return;
 button.disabled=true;status.textContent=tr('A enviar confirmação…');
 try{await call('/api/auth/register',{email:byId('register-email').value.trim(),password:byId('register-password').value,role:freeSignup()?'visitor':byId('register-role').value,area:freeSignup()?(Object.hasOwn(areaRoles,requestedArea)?requestedArea:undefined):byId('register-role').selectedOptions?.[0]?.dataset.area||(Object.hasOwn(areaRoles,requestedArea)?requestedArea:undefined),acceptTerms:byId('register-consent').checked,...(freeSignup()?{flow:'stems_trial',name:byId('trial-name').value,flow_lang:trialLocale()}:{})});status.textContent=tr('Abre a caixa de entrada do teu email e clica na ligação de confirmação para continuares. Se não encontrares a mensagem, verifica as pastas de spam e correio não solicitado.');}
 catch(error){status.textContent=error.message;}
 finally{resetRegistrationPasswords();button.disabled=false;}
}
function validatedCheckout(d){
  const url=new URL(d.checkoutUrl);
  if(url.protocol!=='https:'||url.hostname!=='payhip.com'||!/^\/b\/[A-Za-z0-9]+$/.test(url.pathname)||url.search||url.hash||url.username||url.password||d.amount!==299||d.currency!=='eur')throw Error(tr('Não foi possível validar a ligação de pagamento.'));
  return url;
}
const resume=byId('resume-admission'),resumeCheckout=byId('resume-checkout'),resumeLogin=byId('resume-login');
resume?.addEventListener('click',async ()=>{
 if(admissionMode!=='legacy'||freeSignup())return;
 const email=byId('register-email'),password=byId('register-password'),status=byId('registration-status'),result=byId('resume-result');
 result.hidden=true; resumeCheckout.hidden=true;resumeCheckout.removeAttribute('href');resumeLogin.hidden=true;
 email.setCustomValidity('');
 if(!email.reportValidity()||!password.reportValidity())return;
 resume.disabled=true;status.textContent=tr('A procurar a tua inscrição…');
 try{
  const d=await call('/api/auth/resume-admission',{email:email.value.trim(),password:password.value});
  if(d.admissionActive===true){
   result.hidden=false;resumeLogin.hidden=false;status.textContent=tr('A tua inscrição já está ativa. Não voltes a pagar.');return;
  }
  resumeCheckout.href=validatedCheckout(d).href;resumeCheckout.hidden=false;result.hidden=false;
  status.textContent=tr('Email confirmado. Usa o mesmo email na Payhip. Se já pagaste, não repitas o pagamento: contacta o apoio.');
 }catch(error){status.textContent=error.status===401?tr('Não foi possível retomar. Verifica os dados. Se ainda não confirmaste o email, pede uma nova confirmação.'):error.message;}
 finally{resetRegistrationPasswords();resume.disabled=false;}
});
byId('verify-email').addEventListener('click',async e=>{
 const button=e.target,status=byId('verification-status');if(admissionMode===null||button.disabled)return;button.disabled=true;
 try{
  if(!/^[A-Za-z0-9_-]{43}$/.test(token)){const error=Error(tr('Ligação inválida ou expirada. Pede uma nova confirmação.'));error.status=400;throw error;}
  const d=await call('/api/auth/verify-email',{token,...(trialFlow||admissionMode==='free'?{flow:'stems_trial'}:{})});
  if(d.visitorActive===true&&d.amount===0&&d.checkoutUrl===undefined){status.textContent=tr('Email confirmado. A tua conta VISITOR gratuita está ativa. Podes entrar no portal de acesso.');const visitorLogin=byId('visitor-login');if((trialFlow||admissionMode==='free')&&d.flow==='stems_trial'){
   visitorLogin.href=accountOrigin+'/conta/?flow=stems_trial&lang='+trialLocale();
   visitorLogin.textContent=trialText('Entrar e voltar à Mesa','Sign in and return to the desk');
   // The server validated the single-use token and its stored trial purpose.
   visitorLogin.hidden=false;byId('admission-checkout').hidden=true;byId('after-checkout').hidden=true;token='';button.hidden=true;
   location.replace(visitorLogin.href);return;
  }visitorLogin.hidden=false;byId('admission-checkout').hidden=true;byId('after-checkout').hidden=true;token='';button.hidden=true;return;}
  if(freeSignup()||trialFlow)throw Error(trialText('Não foi possível confirmar o acesso gratuito. Tenta novamente ou contacta o apoio.','Could not confirm free access. Try again or contact support.'));
  const url=validatedCheckout(d);
  byId('admission-checkout').href=url.href;byId('admission-checkout').hidden=false;byId('after-checkout').hidden=false;const back=byId('account-return');if(back&&Object.hasOwn(areaRoles,requestedArea))back.href='https://studiosb6l-artists-api.studiosb6l.workers.dev/conta/?area='+requestedArea;
  status.textContent=tr('Email confirmado. Continua para o Payhip e paga uma única vez, com o mesmo email da conta. O acesso ficará disponível após confirmação do pagamento.');token='';button.hidden=true;
 }catch(error){
  status.textContent=error.status===400?tr('Esta ligação é inválida, expirou ou já foi utilizada. Pede uma nova confirmação no registo.'):error.message;
  byId('verification-recovery').hidden=false;button.disabled=false;
 }
});
})();
