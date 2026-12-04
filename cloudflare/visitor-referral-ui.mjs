export const referralMarkup=`<section aria-labelledby="invite-visitor-title"><h3 id="invite-visitor-title">Convidar e ligar</h3>
<p>Partilha voluntariamente uma ligação para o VISITOR gratuito. Só contamos contas confirmadas por email e não enviamos mensagens em teu nome.</p>
<button type="button" id="visitor-referral-create">Criar ligação pessoal</button>
<button type="button" id="visitor-referral-revoke">Revogar ligação</button>
<button type="button" id="visitor-referral-count">Ver registos confirmados</button>
<p id="visitor-referral-result" role="status"></p>
<label id="visitor-referral-link-label" hidden>Ligação pessoal (expira em 30 dias) <input id="visitor-referral-link" readonly></label></section>`;

export function mountVisitorReferral(){
 const byId=id=>document.getElementById('visitor-referral-'+id);
 const field=byId('link'),label=byId('link-label'),status=byId('result');
 if(!field||!label||!status)return;
 for(const [id,method] of [['create','POST'],['revoke','DELETE'],['count','GET']]){
  byId(id).addEventListener('click',async ()=>{
   const buttons=['create','revoke','count'].map(byId);
   buttons.forEach(b=>b.disabled=true);
   status.textContent='A processar…';
   try{
    const response=await fetch('/api/visitor-referral',{method,credentials:'same-origin',cache:'no-store'});
    const data=await response.json();
    if(!response.ok||data.success!==true){
     status.textContent=response.status===429?'Aguarda antes de criares outra ligação.':'Convites temporariamente indisponíveis.';
     return;
    }
    if(method==='POST'){
     const url=new URL(data.url);
     if(url.origin!=='https://www.studiosb6l.com'||url.pathname!=='/conta/'||url.search!=='?tipo=visitor'||!/^#referral=[A-Za-z0-9_-]{43}$/.test(url.hash))throw Error();
     field.value=url.href;label.hidden=false;field.focus();field.select();
     status.textContent='Ligação criada. Copia-a e partilha-a apenas com quem convidares.';
    }else if(method==='DELETE'){
     field.value='';label.hidden=true;status.textContent='Ligação revogada.';
    }else{
     if(!Number.isSafeInteger(data.confirmed)||data.confirmed<0)throw Error();
     status.textContent='Registos VISITOR confirmados por convite nos últimos 90 dias: '+data.confirmed+'.';
    }
   }catch{status.textContent='Convites temporariamente indisponíveis.';}
   finally{buttons.forEach(b=>b.disabled=false);}
  });
 }
}
