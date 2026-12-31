// Account page language is presentation only. Never change authentication state.
const copy = [
 ['Entra com o email da tua conta. Nunca partilhes a tua palavra-passe por mensagem.','Sign in with your account email. Never share your password in a message.'],
 ['A validação e a publicação são automáticas quando autorizares a divulgação.','Validation and publication are automatic when you authorise sharing.'],
 ['Preenche a ficha da tua área.','Complete the profile for your field.'],
 ['O pagamento dá acesso à conta. A publicação de um perfil é um passo separado, sujeito a candidatura e aprovação manual.','Payment gives access to the account. Publishing a profile is a separate step, subject to application and manual approval.'],
 ['A entrada está temporariamente indisponível. Contacta o apoio para mais informações.','Sign-in is temporarily unavailable. Contact support for more information.'],
 ['Novas inscrições temporariamente indisponíveis.','New registrations are temporarily unavailable.'],
 ['Novas inscrições ainda indisponíveis.','New registrations are not yet available.'],
 ['Criar conta · acesso único de 2,99 €','Create account · one-time access €2.99'],
 ['Criar conta profissional grátis','Create a free professional account'],
 ['Criar conta VISITOR · gratuito','Create a free VISITOR account'],
 ['Ainda não tens conta?','Do not have an account yet?'],
 ['STUDIOSB6L · Página principal','STUDIOSB6L · Home'],
 ['Criar ou atualizar a minha ficha','Create or update my profile'],
 ['A tua ficha profissional','Your professional profile'],
 ['Enviar candidatura de artista','Submit an artist application'],
 ['Pesquisar oportunidades','Browse opportunities'],
 ['Mensagens privadas e avisos','Private messages and notifications'],
 ['Consultar oportunidades personalizadas','View personalised opportunities'],
 ['Publicar e gerir pedidos profissionais','Publish and manage professional requests'],
 ['Centro de ajuda · Falar com o suporte','Help centre · Contact support'],
 ['Contactar apoio','Contact support'],
 ['Subscrição e faturação','Subscription and billing'],
 ['Terminar sessão','Sign out'],
 ['A minha conta','My account'],
 ['Acesso à conta','Account sign-in'],
 ['Palavra-passe','Password'],
 ['>Entrar<','>Sign in<'],
 ['Entra aqui →','Open here →'],
 ['>Administração<','>Administration<'],
 ['>Transmissões<','>Broadcasts<'],
 ['Inscrição AMBASSADOR','AMBASSADOR registration'],
 ['Confirma o teu email e utiliza o convite recebido.','Confirm your email and use the invitation you received.'],
 ['A inscrição e a subscrição AMBASSADOR são gratuitas, sem cartão bancário.','AMBASSADOR registration and subscription are free, with no bank card required.'],
];
const scriptCopy = [
 ['O servidor não confirmou a identidade.','The server did not confirm the identity.'],
 ['Sessão confirmada.','Session confirmed.'],
 ['Sessão iniciada.','Signed in.'],
 ['A confirmar os dados…','Checking your details…'],
 ['Email ou palavra-passe inválidos, ou conta ainda não validada.','Invalid email or password, or account not yet verified.'],
 ['É necessária verificação adicional.','Additional verification is required.'],
 ['Serviço temporariamente indisponível. Tenta mais tarde.','Service temporarily unavailable. Please try again later.'],
 ['Sessão terminada.','Signed out.'],
 ['Não foi possível confirmar o fim da sessão. Tenta novamente.','Could not confirm sign-out. Please try again.'],
 ['A consultar o plano…','Checking your plan…'],
 ['Plano indisponível.','Plan unavailable.'],
 ['Acesso ativo: ','Active access: '],
 ['Conta sem subscrição ativa.','No active subscription.'],
 ['Não foi possível confirmar o plano. Atualiza a página para tentar novamente.','Could not confirm your plan. Refresh the page to try again.'],
 ['VISITOR · gratuito','VISITOR · free'],
 ['Intermédio','Intermediate'],
 ['Administrador','Administrator'],
];
export function accountLanguage(request) {
 const url=request?new URL(request.url):null;
 const requested=url?.searchParams.get('lang');
 const cookie=request?.headers.get('Cookie')?.match(/(?:^|;\s*)b6l_account_lang=(en|pt)(?:;|$)/)?.[1];
 const lang=requested==='en'||requested==='pt'?requested:cookie||(request?'en':'pt');
 return {lang,url,remember:requested==='en'||requested==='pt'};
}
const escape=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
export function localiseAccount(html,{lang,url},nonce) {
 // Keep script logic separate from markup; translate only quoted UI strings.
 const parts=html.split(/(<script\b[^>]*>[\s\S]*?<\/script>)/g);
 for(let i=0;i<parts.length;i++){
  if(i%2){
   if(lang==='en'){
    for(const [a,b] of scriptCopy)parts[i]=parts[i].replaceAll("'"+a+"'","'"+b+"'");
    if(parts[i].startsWith('<script>')){parts[i]=parts[i].replace('<script>','<script nonce="'+nonce+'">').replace("const mesaLang=mesaFlow.get('lang');","const mesaLang='en';").replace("location.replace('/estudio/stems/teste/');","location.replace('/estudio/stems/teste/?lang=en');");}
   }
  }else{
   if(lang==='en'){
    parts[i]=parts[i].replace('<html lang="pt">','<html lang="en">');
    for(const [a,b] of copy)parts[i]=parts[i].replaceAll(a,b);
   }
   // Carry the chosen language into first-party navigation, not external links or APIs.
   parts[i]=parts[i].replace(/href="([^"]+)"/g,(whole,href)=>{
    if(!/^\/conta\/(?:[?#]|$)|^https:\/\/www\.studiosb6l\.com\//.test(href))return whole;
    const u=new URL(href,'https://studiosb6l-artists-api.studiosb6l.workers.dev');
    u.searchParams.set('lang',lang);
    return 'href="'+escape(href.startsWith('/')?u.pathname+u.search+u.hash:u.href)+'"';
   });
  }
 }
 const hidden=['flow','area','tipo'].flatMap(key=>{
  const value=url?.searchParams.get(key);
  return value&&/^[a-z0-9_-]{1,60}$/i.test(value)?['<input type="hidden" name="'+key+'" value="'+escape(value)+'">']:[];
 }).join('');
 const selector='<form id="account-language" method="get" action="/conta/" style="margin:12px 0"><label for="account-lang">'+(lang==='en'?'Language':'Idioma')+'</label>'+hidden+
 '<select id="account-lang" name="lang" style="font:inherit;padding:8px"><option value="en"'+(lang==='en'?' selected':'')+'>English</option><option value="pt"'+(lang==='pt'?' selected':'')+'>Português</option></select> <button type="submit" style="margin-top:0">'+(lang==='en'?'Apply':'Aplicar')+'</button></form>';
 const script='<script nonce="'+nonce+'">document.getElementById("account-language").addEventListener("submit",()=>{document.getElementById("account-language").action=location.pathname+location.hash;});</script>';
 return parts.join('').replace('<main>','<main>'+selector).replace('</body>',script+'</body>');
}
