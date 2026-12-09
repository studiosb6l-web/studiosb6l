import {ACCOUNT_ORIGIN} from './auth-origins.mjs';

const css='*{box-sizing:border-box}body{margin:0;background:#0b1019;color:#f5e1bb;font:1rem/1.5 system-ui,sans-serif}main{max-width:38rem;margin:auto;padding:2rem 1rem}a{color:#efcb81}form,section{background:#152234;border:1px solid #735b3c;border-radius:12px;padding:1rem;margin:1rem 0}label{display:block;margin:.75rem 0 .25rem}input,button{font:inherit;border-radius:7px;padding:.65rem;width:100%}input{background:#0b1019;border:1px solid #a68e61;color:#fff}button{margin-top:1rem;background:#efcb81;color:#100f0c;border:0;font-weight:650}button[disabled]{opacity:.6}:focus-visible{outline:2px solid #fff;outline-offset:3px}';
function page(title,body,script=''){
 const nonce=crypto.randomUUID().replace(/-/g,'');
 const markup='<!doctype html><html lang="pt"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+title+' | STUDIOSB6L</title><style nonce="'+nonce+'">'+css+'</style><main><nav><a href="/conta/">A minha conta</a> · <a href="/ajuda/">Suporte</a></nav>'+body+'</main>'+(script?'<script nonce="'+nonce+'">'+script+'</script>':'')+'</html>';
 return new Response(markup,{headers:{
  'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'"
 }});
}
const recoveryScript=`(()=>{
 const start=document.getElementById('start'),redeem=document.getElementById('redeem'),status=document.getElementById('feedback');
 const params=new URLSearchParams(location.hash.slice(1));let token=params.get('reset')||'';
 if(location.hash)history.replaceState(null,'',location.pathname);
 if(/^[A-Za-z0-9_-]{43}$/.test(token)){start.hidden=true;redeem.hidden=false;}else if(token){token='';status.textContent='Pede uma nova ligação de recuperação.';}
 async function post(url,body,button){
  button.disabled=true;status.textContent='A processar…';
  try{const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},referrerPolicy:'no-referrer',body:JSON.stringify(body)});
   const result=await response.json().catch(()=>({})); return {response,result};
  }catch{return {};}finally{button.disabled=false;}
 }
 start.addEventListener('submit',async e=>{
  e.preventDefault(); const f=e.currentTarget, values=new FormData(f);
  const {response}=await post('/api/auth/recovery/start',{email:values.get('email')},f.querySelector('button'));
  status.textContent=response?.status===202?'Se a conta for elegível, vais receber uma ligação. Verifica também o spam.':'Não foi possível fazer o pedido agora. Tenta mais tarde.';
 });
 redeem.addEventListener('submit',async e=>{
  e.preventDefault();const f=e.currentTarget,values=new FormData(f);
  const password=values.get('password'),passwordConfirmation=values.get('passwordConfirmation');
  if(password!==passwordConfirmation){status.textContent='As palavras-passe não coincidem.';return;}
  const {response,result}=await post('/api/auth/recovery/redeem',{token,password,passwordConfirmation},f.querySelector('button'));
  if(response?.ok&&result?.success){token='';f.reset();f.hidden=true;status.textContent='Palavra-passe alterada. Volta à tua conta para entrar.';}
  else status.textContent=response?.status===400?'A ligação não é válida ou expirou. Pede uma nova ligação.':'Não foi possível concluir agora. Tenta mais tarde.';
 });
})();`;
export function customerRecoveryPage(request,env={}){
 if(new URL(request.url).origin!==ACCOUNT_ORIGIN||request.method!=='GET')return new Response(null,{status:404});
 const intro='<h1>Recuperar a palavra-passe</h1><p>Usa o email confirmado na tua conta. Não precisas de indicar um telefone.</p>';
 if(env.CUSTOMER_RECOVERY_ENABLED!=='true'||env.STOP_SERVICE==='true'||env.PREVIEW_ISOLATED==='true')return page('Recuperação da conta',intro+'<p>Se não consegues aceder à conta, <a href="/ajuda/">consulta o suporte</a>. Nunca envies a palavra-passe ou códigos.</p>');
 return page('Recuperação da conta',intro+'<form id="start"><label for="email">Email da conta</label><input id="email" name="email" type="email" autocomplete="email" maxlength="254" required><button type="submit">Pedir ligação de recuperação</button></form><form id="redeem" hidden><label for="password">Nova palavra-passe</label><input id="password" name="password" autocomplete="new-password" type="password" minlength="12" maxlength="128" required><label for="password-confirmation">Repete a palavra-passe</label><input id="password-confirmation" name="passwordConfirmation" autocomplete="new-password" type="password" minlength="12" maxlength="128" required><button type="submit">Guardar palavra-passe</button></form><p id="feedback" role="status" aria-live="polite"></p><p>Administradores: <a href="/administracao/">usa a entrada de administrador</a>. Esta recuperação não altera a subscrição nem o email.</p>',recoveryScript);
}
export function customerSecurityPage(request){
 if(new URL(request.url).origin!==ACCOUNT_ORIGIN||request.method!=='GET')return new Response(null,{status:404});
 return page('Segurança da conta','<h1>Segurança da conta</h1><section><h2>Alterar o email de entrada</h2><p>Entra na tua conta e abre um pedido com a categoria <strong>Acesso</strong>. A alteração é revista e não é aplicada automaticamente. O suporte confirma a tua identidade antes de qualquer alteração. Nunca envies palavras-passe, códigos do autenticador ou dados de cartão.</p><a href="/ajuda/">Abrir o centro de ajuda</a></section><section><h2>Recuperar acesso</h2><p>Para contas de cliente, usa o email confirmado. Para administradores, entra com a aplicação autenticadora ou com um dos teus códigos de recuperação.</p><a href="/conta/recuperar/">Recuperar a palavra-passe</a></section>');
}
