let quotaState=null,studioOp=null,confirmedOp=null,requiresFreshDelivery=false;
let quotaReadGeneration=0,quotaWrites=0,quotaTimer=null;
const tt=s=>(globalThis.stemT?.(s)??s);
function quotaBox(){return document.getElementById('quotaNotice')||document.getElementById('qaQuota');}
let som2030Load=null;
function quotaMsg(d){
 if(d.ok===true&&d.som2030===true&&!som2030Load)
  som2030Load=import('./som2030-mesa.mjs').catch(()=>{som2030Load=null;});
 quotaState=d;const out=quotaBox();if(!out)return;out.hidden=false;out.replaceChildren();if(quotaTimer){clearTimeout(quotaTimer);quotaTimer=null;}
 if(d.ok||d.error==='quota_exhausted'){
  const title=document.createElement('strong');
  const template=(copy,vars)=>globalThis.B6LI18n?.t?.(copy,copy,vars)??copy.replace(/\{(\w+)\}/g,(_,key)=>String(vars[key]??''));
  const exhausted=!d.unlimited&&Number(d.remaining)===0;
  title.textContent=d.unlimited?tt('Administração · sem limite mensal'):template('Pro Business · {used} de {max} utilizadas · {remaining} restantes',{used:d.limit-d.remaining,max:d.limit,remaining:d.remaining});
  out.append(title);
  if(d.ok===true&&d.accompaniment===true){
    const link=document.createElement('a');link.href='/estudio/stems/acompanhamento.html';
    link.textContent=tt('Acompanhamento instrumental');out.append(document.createTextNode(' · '),link);
  }
  if(exhausted)out.append(document.createTextNode(' · '+tt('Limite mensal atingido. Aguarda pelo próximo mês.')));
  if(!d.unlimited&&Number.isFinite(d.endsAt)){
   const when=new Date(d.endsAt),time=document.createElement('time');
   const date=new Intl.DateTimeFormat(document.documentElement.lang||'en',{
    day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'}).format(when);
   time.dateTime=when.toISOString();time.textContent=' · '+template('Disponível novamente a {date}.',{date});
   out.append(time);
   const until=d.endsAt-Date.now();if(until>0)quotaTimer=setTimeout(statusQuota,Math.min(until+500,86400000));
  }
 }else {
  out.textContent=tt(d.error==='pro_business_required'?'Mesa de Stems & Master: exclusiva do Pro Business. ':d.error==='sign_in_required'?'Inicia sessão para usar a Mesa de Stems & Master. ':d.error==='operation_expired'?'A utilização anterior expirou na mudança de mês. Confirma um novo processamento.':'Não foi possível confirmar o acesso; tenta novamente.');
  if(d.error==='pro_business_required'){const link=document.createElement('a');link.href='/#b6l-membership-preview';link.textContent=tt('Ver upgrade Pro Business');out.append(link);}
 }
}
async function statusQuota(){
 if(quotaWrites)return;
 const gen=++quotaReadGeneration;
 try{const r=await fetch('/api/stems/status',{credentials:'same-origin',cache:'no-store'});const d=await r.json();if(gen===quotaReadGeneration&&!quotaWrites)quotaMsg(d);}
 catch{if(gen===quotaReadGeneration&&!quotaWrites)quotaMsg({ok:false,error:'network'});}
}
async function reserveQuota(){
 studioOp??=crypto.randomUUID();const requestKey=studioOp;
 quotaWrites++;++quotaReadGeneration;
 try{const r=await fetch('/api/stems/use',{method:'POST',headers:{'X-Studio-Operation':requestKey},credentials:'same-origin',cache:'no-store'});const d=await r.json();
  if(studioOp!==requestKey)return false;
  quotaMsg(d);if(!r.ok||!d.ok){if(d.error==='operation_expired')studioOp=null;return false;}
  confirmedOp=requestKey;return true;
 }catch{if(studioOp===requestKey)quotaMsg({ok:false,error:'network'});return false;}
 finally{quotaWrites--;}
}
window.addEventListener('DOMContentLoaded',statusQuota);
window.addEventListener('focus',statusQuota);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)statusQuota();});
