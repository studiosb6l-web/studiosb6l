import {SECTORS} from './professional-profile-schema.mjs';
function adminClient(sectors){
 const $=id=>document.getElementById(id),status=message=>{$('status').textContent=message;};
 async function api(path,data){const r=await fetch('/api/ambassador/'+path,{method:data===undefined?'GET':'POST',credentials:'same-origin',headers:data===undefined?{}:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)});const j=await r.json();if(!r.ok||!j.success)throw Error(j.error||'Serviço indisponível.');return j;}
 for(const [value,sector] of Object.entries(sectors)){const label=document.createElement('label'),checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.name='sector';checkbox.value=value;label.append(checkbox,document.createTextNode(' '+sector.label));$('sectors').append(label);}
 let page=1,requestId=0;
 async function load(target=page){
  const revision=++requestId;
  $('prev').disabled=$('next').disabled=true;
  const history=$('show-history').checked;
  try{
   const query=target===1&&!history?'':'?page='+target+(history?'&history=1':'');
   const data=await api('admin/invites'+query);
   if(revision!==requestId)return false;
   if(!data.items.length&&target>1)return load(target-1);
   page=target;
   $('invites').replaceChildren();
   for(const item of data.items){
    const card=document.createElement('article'),title=document.createElement('h3'),details=document.createElement('p');
    title.textContent=item.email;
    const used=item.redeemedAt!==null,revoked=item.revokedAt!==null,expired=!used&&item.expiresAt<=Date.now();
    const state=revoked?(used?'Estatuto retirado':'Convite cancelado'):used?'Estatuto atribuído':expired?'Expirado':'Convite pendente';
    details.textContent=state+' · '+item.sectors.map(s=>sectors[s]?.label||s).join(', ')+(used?'':' · Validade: '+new Date(item.expiresAt).toLocaleString());
    card.append(title,details);
    if(!revoked&&!expired){
     const button=document.createElement('button');
     button.textContent=used?'Retirar estatuto de embaixador':'Cancelar convite';
     button.type='button';
     button.addEventListener('click',async()=>{
      const question=used?'Retirar o estatuto e os benefícios de embaixador a '+item.email+'? Esta ação não apaga a conta.':'Cancelar o convite de '+item.email+'? A ligação deixará de poder ser usada.';
      if(!window.confirm(question))return;
      button.disabled=true;
      try{
       const result=await api('admin/revoke',{id:item.id,expectedUsed:used});
       $('link').value='';$('result').hidden=true;
       if(await load())status(result.revoked?(used?'Estatuto de embaixador retirado.':'Convite cancelado.'):'O estado mudou. Confirma o registo atualizado antes de voltar a tentar.');
      }catch(e){status(e.message);button.disabled=false;}
     });
     card.append(button);
    }
    $('invites').append(card);
   }
   if(!data.items.length)$('invites').textContent=history?'Ainda não há histórico.':'Ainda não há convites ativos.';
   $('page').textContent='Página '+page;
   $('prev').disabled=page===1;
   $('next').disabled=!data.hasNext;
   $('generate').disabled=false;
   return true;
  }catch(e){if(revision===requestId){status(e.message);$('generate').disabled=true;$('invites').replaceChildren();}return false;}
 }
 $('form').addEventListener('submit',async event=>{event.preventDefault();$('generate').disabled=true;$('link').value='';$('result').hidden=true;try{const selected=[...document.querySelectorAll('input[name=sector]:checked')].map(c=>c.value);if(!selected.length)throw Error('Seleciona pelo menos uma área profissional.');const j=await api('admin/issue',{email:$('email').value,sectors:selected});$('form').reset();await load(1);$('link').value=j.url;$('expiry').textContent='Válido até '+new Date(j.expiresAt).toLocaleString();$('result').hidden=false;status('Convite criado. Copia a ligação e entrega-a em privado ao destinatário.');}catch(e){status(e.message);}finally{$('generate').disabled=false;}});
 $('copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('link').value);status('Ligação copiada.');}catch{$('link').focus();$('link').select();status('Seleciona e copia a ligação.');}});
 $('refresh').addEventListener('click',()=>load());
 $('show-history').addEventListener('change',()=>load(1));
 $('prev').addEventListener('click',()=>load(page-1));
 $('next').addEventListener('click',()=>load(page+1));
 load();
}
function recipientClient(){
 const $=id=>document.getElementById(id);let token=/^#invite=([a-f0-9]{64})$/.exec(location.hash)?.[1];
 history.replaceState(null,'',location.pathname);
 if(!token){$('status').textContent='A ligação de convite está incompleta ou é inválida.';return;}
 const register=$('register-invite');register.href='/conta/#invite='+token;register.hidden=false;
 $('accept').disabled=false;
 $('accept').addEventListener('click',async()=>{$('accept').disabled=true;try{const r=await fetch('/api/ambassador/redeem',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})});const j=await r.json();if(!r.ok||!j.success)throw Error(j.error||'Não foi possível aceitar o convite.');token=null;$('status').textContent='Convite aceite. O estatuto AMBASSADOR foi associado à tua conta, sem cobrança.';$('login-help').hidden=true;}catch(e){$('status').textContent=e.message;$('accept').disabled=false;}});
}
export async function ambassadorPortal({admin=false}={}){
 // Wrangler/esbuild may wrap local declarations in its name-only helper.
 // The browser receives a string, so it needs an isolated helper of its own.
 const client=admin?'('+adminClient.toString()+')('+JSON.stringify(SECTORS).replace(/</g,'\\u003c')+');':'('+recipientClient.toString()+')();';
 const script='(()=>{const __name=fn=>fn;'+client+'})();';
 const hash=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(script)))));
 const body=admin?`<h1>Convites AMBASSADOR</h1><p>Convites exclusivos do fundador. Quem aceita fica isento da inscrição e subscrição enquanto mantiver o estatuto. As ligações de angariação para alunos e clientes pagantes são independentes.</p><form id="form"><label for="email">Email do destinatário</label><input id="email" type="email" autocomplete="off" maxlength="254" required><fieldset><legend>Áreas profissionais</legend><div id="sectors" class="choices"></div></fieldset><button id="generate" disabled>Gerar ligação privada</button></form><section id="result" hidden><label for="link">Ligação privada — mostrada apenas agora</label><input id="link" readonly autocomplete="off" spellcheck="false"><p id="expiry"></p><button id="copy" type="button">Copiar ligação</button><p>Válida durante sete dias, para uma única utilização pelo email indicado. Se perderes a ligação, revoga o convite e cria outro.</p></section><h2>Gerir convites e embaixadores</h2><p>Os convites cancelados, os expirados e os estatutos retirados ficam no histórico. O painel não apaga contas nem cancela subscrições.</p><label><input id="show-history" type="checkbox"> Mostrar histórico</label><button id="refresh" type="button">Atualizar lista</button><div id="invites"></div><nav aria-label="Páginas da lista"><button id="prev" type="button" disabled>Anterior</button><p id="page" aria-live="polite"></p><button id="next" type="button" disabled>Seguinte</button></nav>`:`<h1>Convite AMBASSADOR</h1><p>Este convite é pessoal e só pode ser aceite pela conta associada ao email indicado pelo fundador. Não pede cartão nem cria uma cobrança.</p><p id="login-help">Para aceitar, é necessária uma conta ativa com o email confirmado. Se já tens conta, <a href="/conta/" target="_blank" rel="noopener noreferrer">inicia sessão noutro separador</a> e volta aqui para aceitar. Se ainda não tens conta, utiliza a inscrição por convite. Não efetues um pagamento para aceitar este convite.</p><p><a id="register-invite" hidden>Criar conta por convite</a></p><button id="accept" type="button" disabled>Aceitar convite</button>`;
 return new Response(`<!doctype html><html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>AMBASSADOR | STUDIOSB6L</title><style>*{box-sizing:border-box}body{margin:0;background:#f4f1e9;color:#142337;font:17px/1.6 system-ui}main{max-width:850px;margin:auto;padding:24px}nav{display:flex;gap:20px;flex-wrap:wrap}a{color:#142337}img{max-width:220px;width:60%;height:auto;display:block;margin:20px auto}input,button{font:inherit;padding:12px;border:1px solid #64748b;border-radius:8px}input:not([type=checkbox]){display:block;width:100%;min-width:0}label{display:block;margin-top:12px}button{background:#142337;color:#fff;margin:12px 0;cursor:pointer}button:disabled{opacity:.5;cursor:not-allowed}fieldset{margin-top:18px;border:1px solid #aeb5bf}.choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr))}article,section{border:1px solid #aeb5bf;padding:18px;border-radius:12px;margin:18px 0;overflow-wrap:anywhere}h3{margin-top:0}#status{min-height:2em;overflow-wrap:anywhere}[hidden]{display:none!important}</style></head><body><main><nav><a href="https://www.studiosb6l.com/">STUDIOSB6L</a>${admin?'<a href="/administracao/">Administração</a>':'<a href="/conta/">A minha conta</a>'}</nav><img src="https://www.studiosb6l.com/assets/brand/studiosb6l-logo-navy.png" alt="STUDIOSB6L — International Music Platform"><p id="status" role="status" aria-live="polite"></p>${body}</main><script>${script}</script></body></html>`,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'none'; script-src 'sha256-"+hash+"'; style-src 'unsafe-inline'; img-src https://www.studiosb6l.com; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"}});
}
