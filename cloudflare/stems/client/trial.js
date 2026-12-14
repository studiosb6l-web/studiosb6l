(()=>{'use strict';
const base='/api/stems/trial/', locale=new URLSearchParams(location.search).get('lang')==='pt'?'pt':'en';
const copy={
 pt:{tools:'Ferramentas de estúdio',raiox:'Explorar o Raio-X pessoal',label:'Explorar o LABEL',heading:'Teste gratuito · Mesa de Stems & Master',start:'Experimenta com uma faixa tua',limit:'Uma faixa por conta. WAV (PCM), até 5 minutos e 50 MB. Sem cartão no registo do teste.',signin:'Iniciar sessão',register:'Criar conta gratuita',file:'Escolher ficheiro WAV',run:'Processar a minha faixa',preview:'Ouve a tua pré-escuta',previewInfo:'Podes voltar a esta página e ouvir enquanto a pré-escuta estiver disponível.',export:'Entrega final',locked:'Estas opções estão bloqueadas no teste gratuito.',wav:'WAV 24-bit / 48 kHz',mp3:'MP3 320 kbps',stems:'Exportar stems individuais',distribution:'Pedir registo / distribuição',close:'Fechar',subscribe:'Ativar subscrição mensal',purchase:'Fazer compra avulsa',loading:'A verificar o acesso ao teste…',signedOut:'Inicia sessão ou cria uma conta gratuita para testar sem cartão.',unavailable:'O teste gratuito ainda não está disponível. Nenhum crédito foi utilizado.',active:'Modo Teste Gratuito Ativo — Tens 1 teste completo disponível para experimentar a plataforma.',used:'Teste gratuito concluído — Ativa um plano para descarregar os teus ficheiros em alta definição.',paid:'Já tens um plano ativo. Abre a Mesa para utilizar as ferramentas do teu plano.',openPaid:'Abrir a Mesa',before:'Desbloqueia a entrega final de acordo com o teu plano.',after:'O teu som está pronto. Desbloqueia a versão final de acordo com o teu plano.',genericPurchase:'A compra avulsa não está disponível neste momento.',testPurchase:'Preço de ensaio:',busy:'A processar a tua faixa. Não feches a página.',invalid:'Escolhe um WAV PCM válido com até 5 minutos e 50 MB.',failed:'Não foi possível concluir o processamento. Verifica o estado do crédito antes de tentar novamente.',network:'Não foi possível confirmar o estado do teste. Tenta novamente mais tarde.',listenFailed:'A pré-escuta não abriu. Volta a verificar a disponibilidade.'},
 en:{tools:'Studio tools',raiox:'Explore personal Raio-X',label:'Explore LABEL',heading:'Free trial · Stems & Master Desk',start:'Try it on your own track',limit:'One track per account. WAV (PCM), up to 5 minutes and 50 MB. No card required to register for the trial.',signin:'Sign in',register:'Create a free account',file:'Choose a WAV file',run:'Process my track',preview:'Listen to your preview',previewInfo:'You can return to this page to listen while your preview is available.',export:'Final delivery',locked:'These options are locked on the free trial.',wav:'WAV 24-bit / 48 kHz',mp3:'MP3 320 kbps',stems:'Export individual stems',distribution:'Registration / distribution requests',close:'Close',subscribe:'Activate a monthly subscription',purchase:'Make a one-off purchase',loading:'Checking trial access…',signedOut:'Sign in or create a free account to try without a card.',unavailable:'The free trial is not available yet. No credit was used.',active:'Free Trial Active — You have 1 full trial to try the platform.',used:'Free trial complete — Activate a plan to download your files in high definition.',paid:'You already have an active plan. Open the desk to use your tools.',openPaid:'Open the desk',before:'Unlock final delivery according to your plan.',after:'Your sound is ready. Unlock the final version according to your plan.',genericPurchase:'The one-off purchase is not available right now.',testPurchase:'Sandbox price:',busy:'Processing your track. Keep this page open.',invalid:'Choose a valid PCM WAV file up to 5 minutes and 50 MB.',failed:'Processing did not finish. Check your remaining credit before trying again.',network:'Could not check the trial status. Try again later.',listenFailed:'The preview could not be opened. Check again later.'}
}[locale];
document.documentElement.lang=locale==='pt'?'pt-PT':'en';
document.title=copy.heading+' | STUDIOSB6L';
const get=id=>document.getElementById('trial-'+id);
for(const node of document.querySelectorAll('[data-copy]'))node.textContent=copy[node.dataset.copy];
const banner=get('banner'),message=get('message'),form=get('form'),file=get('file'),run=get('run'),
 audio=get('audio'),preview=get('preview'),modal=get('modal'),purchase=get('purchase'),auth=get('auth');
get('register').href='https://www.studiosb6l.com/conta/?tipo=visitor&flow=stems_trial&lang='+locale+'#registration-panel';
get('subscribe').href='https://www.studiosb6l.com/?lang='+locale+'#b6l-membership-preview';
get('tools').setAttribute('aria-label',copy.tools);
get('raiox').href='https://www.studiosb6l.com/raio-x/estudio/?lang='+locale;
get('label').href='https://www.studiosb6l.com/label/?lang='+locale;
let state=null,busy=false,checking=false;
function setSource(want){
 const src=base+'preview';
 if(want&&audio.getAttribute('src')!==src)audio.setAttribute('src',src);
 if(!want&&audio.hasAttribute('src')){audio.pause();audio.removeAttribute('src');audio.load();}
 preview.hidden=!want;
}
function paint(d){
 state=d;
 const visible=d?.enabled===true&&d.plan_tier==='free'&&d.subscription_status==='inactive'&&[0,1].includes(d.trial_credits);
 const allowed=visible&&d.trial_credits===1&&d.available===true;
 const paid=d?.enabled===true&&d.subscription_status==='active'&&['pro','studio'].includes(d.plan_tier);
 auth.hidden=d?.status!==401;
 const signedOut=d?.status===401;
 const paidShortcut=get('sign-in');
 paidShortcut.href='/conta/?flow=stems_trial&lang='+locale;
 paidShortcut.textContent=copy.signin;
 get('register').hidden=false;
 if(paid){auth.hidden=false;paidShortcut.href='/estudio/stems/?lang='+locale;paidShortcut.textContent=copy.openPaid;get('register').hidden=true;}
 banner.textContent=signedOut?copy.signedOut:paid?copy.paid:visible&&d.trial_credits===0?copy.used:allowed?copy.active:d?.reason==='network'?copy.network:copy.unavailable;
 form.hidden=signedOut||paid||!visible;
 run.disabled=busy||!visible||(!allowed&&d.trial_credits===1);
 file.disabled=busy||!allowed;
 file.required=allowed;
 get('exports').hidden=!visible;
 setSource(visible&&d.preview_available===true&&d.trial_credits===0);
}
function showModal(){
 get('modal-title').textContent=state?.preview_available===true?copy.after:copy.before;
 const info=state?.purchase;
 const known=info?.currency==='EUR'&&Number.isSafeInteger(info.amount)&&info.amount>0;
 const sandbox=state?.purchase?.sandbox===true;
 // Until a separate authenticated checkout is wired, this is a visible but disabled choice.
 purchase.disabled=true;
 get('purchase-note').textContent=(sandbox&&known?copy.testPurchase+' '+new Intl.NumberFormat(locale==='pt'?'pt-PT':'en-IE',{style:'currency',currency:'EUR'}).format(info.amount/100)+'. ':'')+copy.genericPurchase;
 if(!modal.open)modal.showModal();
}
async function status(){
 if(checking||busy)return;
 checking=true;
 try{
  const r=await fetch(base+'status',{credentials:'same-origin',cache:'no-store',redirect:'error'});
  const data=await r.json().catch(()=>null);
  paint(r.ok&&data&&typeof data==='object'?data:{status:r.status,reason:data?.reason});
 }catch{paint({reason:'network'});}
 finally{checking=false;}
}
for(const button of document.querySelectorAll('.trial-lock'))button.addEventListener('click',showModal);
audio.addEventListener('error',()=>{if(!preview.hidden)message.textContent=copy.listenFailed;});
form.addEventListener('submit',async e=>{
 e.preventDefault();
 if(busy||checking||state?.enabled!==true||state.plan_tier!=='free'||state.subscription_status!=='inactive')return;
 if(state.trial_credits===0){showModal();return;}
 if(state.available!==true||state.trial_credits!==1)return;
 const source=file.files[0],max=state.limits?.bytes;
 if(!source||!Number.isSafeInteger(max)||max<44||max>50000000||source.size<=44||source.size>max||!/\.wav$/i.test(source.name)){
   message.textContent=copy.invalid;return;
 }
 busy=true;run.disabled=true;file.disabled=true;message.textContent=copy.busy;
 try{
  const r=await fetch(base+'process',{method:'POST',headers:{'Content-Type':'audio/wav'},body:source,credentials:'same-origin',cache:'no-store',redirect:'error'});
  if(!r.ok){message.textContent=[400,413,415,422].includes(r.status)?copy.invalid:copy.failed;}
  else message.textContent='';
 }catch{message.textContent=copy.failed;}
 finally{busy=false;await status();}
});
banner.textContent=copy.loading;
window.addEventListener('focus',status);
status();
})();
