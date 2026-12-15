import {createHash} from 'node:crypto';

export function privateGroupsPortal(){
 const script=`
 const $=id=>document.getElementById(id);
 const cats={classes:'Turmas',teachers:'Professores',professionals:'Grupos de trabalho'};
 let current=null, list=[];
 const err=e=>{$('status').textContent=e.message;};
 async function api(path,body){
  const res=await fetch('/api/groups'+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
  const d=await res.json();if(!res.ok)throw Error(d.error||'Serviço indisponível.');return d;
 }
 function make(tag,t){const n=document.createElement(tag);if(t)n.textContent=t;return n;}
 function action(label,fn){const b=make('button',label);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){err(e);}finally{b.disabled=false;}};return b;}
 function status(t){$('status').textContent=t;}
 function matches(){
  const s=$('profile');s.replaceChildren(new Option('Seleciona um contacto',''));
  const add=({id,name})=>{if(id&&![...s.options].some(o=>o.value===id))s.add(new Option(name||'Perfil',id));};
  api('/contacts').then(d=>(d.contacts||[]).forEach(add)).catch(()=>{});
  fetch('/api/profiles/matches',{credentials:'same-origin'}).then(r=>r.json()).then(d=>{
   for(const i of d.items||[])if(i.profile?.id)add(i.profile);
  }).catch(()=>{});
 }
 async function refresh(){
  const d=await api('');list=d.groups;$('create').hidden=!d.canCreate;
  $('eligibility').textContent=d.canCreate?'':'Podes aceitar convites. Para criar um grupo, é preciso um perfil profissional ativo.';
  $('invites').replaceChildren();$('groups').replaceChildren();
  let invites=0,groups=0;
  for(const g of list){
   const item=make('article');item.append(make('strong',g.title),make('p',cats[g.category]));
   const change=async(kind,label)=>{await api('/'+g.id+'/'+kind,{});await refresh();status(label);};
   if(g.status==='pending'){invites++;item.append(action('Aceitar convite',()=>change('accept','Entraste no grupo.')),action('Recusar convite',()=>change('decline','Convite recusado.')));$('invites').append(item);}
   else{groups++;item.append(action('Abrir grupo',()=>open(g)));$('groups').append(item);}
  }
  if(!invites)$('invites').append(make('p','Sem convites pendentes.'));
  if(!groups)$('groups').append(make('p','Ainda não pertences a nenhum grupo.'));
  if(current&&!list.some(g=>g.id===current.id&&g.status==='active')){current=null;$('conversation').hidden=true;}
 }
 async function posts(g){
  const d=await api('/'+g.id+'/posts');const box=$('messages');box.replaceChildren();
  if(!d.posts.length)box.append(make('p','Ainda não há mensagens para ti neste grupo.'));
  for(const post of d.posts){
   const card=make('article');card.append(make('strong',post.mine?'Tu':post.sender),make('p',post.body));
   if(!post.mine)card.append(action('Denunciar',async()=>{const reason=prompt('Motivo da denúncia (até 300 caracteres)');if(reason?.trim()){await api('/'+g.id+'/report',{seq:post.seq,reason});status('Denúncia enviada.');}}));
   box.append(card);
  }
 }
 async function open(g){
  current=g;$('conversation').hidden=false;$('name').textContent=g.title;$('actions').replaceChildren();
  $('invite').hidden=!g.isOwner;if(g.isOwner)matches();
  const exit=g.isOwner?'close':'leave',label=g.isOwner?'Encerrar grupo':'Sair do grupo';
  $('actions').append(action('Atualizar mensagens',()=>posts(g)),action(label,async()=>{
   if(!confirm(g.isOwner?'Encerrar o grupo para todos os membros?':'Sair do grupo e deixar de ver a conversa?'))return;
   await api('/'+g.id+'/'+exit,{});await refresh();status(g.isOwner?'Grupo encerrado.':'Saíste do grupo.');
  }));
  await posts(g);$('name').focus();
 }
 $('create').onsubmit=async e=>{e.preventDefault();const button=e.submitter;button.disabled=true;try{await api('/create',{title:$('title').value,category:$('category').value});$('title').value='';await refresh();status('Grupo criado. Já podes abrir o grupo e convidar pessoas.');}catch(ex){err(ex);}finally{button.disabled=false;}};
 $('invite').onsubmit=async e=>{e.preventDefault();const g=current,button=e.submitter;if(!g)return;button.disabled=true;try{await api('/'+g.id+'/invite',{profileId:$('profile').value});$('profile').value='';status('Convite enviado. A pessoa só entra se aceitar.');}catch(ex){err(ex);}finally{button.disabled=false;}};
 $('send').onsubmit=async e=>{e.preventDefault();const g=current,button=e.submitter;if(!g)return;button.disabled=true;try{await api('/'+g.id+'/posts',{body:$('body').value});$('body').value='';await posts(g);status('Mensagem enviada ao grupo.');}catch(ex){err(ex);}finally{button.disabled=false;}};
 document.querySelectorAll('[data-category]').forEach(x=>x.onclick=()=>{$('category').value=x.dataset.category;if(!$('create').hidden)$('title').focus();});
 const pick=new URLSearchParams(location.search).get('categoria');
 if(pick&&Object.hasOwn(cats,pick))$('category').value=pick;
 $('reload').onclick=()=>refresh().catch(err);refresh().catch(err);
 `;
 const html=`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Grupos privados | STUDIOSB6L</title>
 <style>*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;color:#f3ecdf;background:#0b111c;font:16px/1.55 system-ui}main{max-width:950px;margin:auto;padding:20px}a,h1,h2,h3{color:#f0ca80}h1{font-size:clamp(2rem,4vw,3rem);margin-bottom:0}.tag{color:#e9bd73;letter-spacing:.11em;font-size:.8rem}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}article,form,.panel{background:#152338;border:1px solid #6c5735;border-radius:12px;padding:14px;margin:12px 0}article p{margin:.5rem 0;white-space:pre-wrap;overflow-wrap:anywhere}button,input,textarea,select{font:inherit}button{background:#e8c27d;color:#181720;font-weight:650;border:0;border-radius:7px;min-height:44px;padding:8px 13px;margin:4px 8px 4px 0;cursor:pointer}button:disabled{opacity:.6}label{display:block}input,select,textarea{width:100%;margin:.3rem 0 .65rem;padding:10px;border:1px solid #ad8b54;border-radius:6px;color:#fff;background:#121b2c}textarea{min-height:86px}#status{min-height:1.55em;color:#ffdd9f}.small{color:#d8d1c7}</style></head>
 <body><main><a href="/mensagens/">Voltar às mensagens privadas</a><p class="tag">STUDIOSB6L · CONVERSAS POR CONVITE</p><h1>Grupos privados</h1>
 <p>Cria um espaço para a tua turma ou equipa. Cada grupo tem até 12 pessoas, incluindo quem o cria.</p>
 <div class="cards">
 <article><h2>Turmas</h2><p>Convida os alunos que já fazem parte da tua turma. Usa o grupo para combinar horários, partilhar exercícios ou avisar de mudanças.</p><button type="button" data-category="classes">Escolher Turmas</button></article>
 <article><h2>Professores</h2><p>Convida colegas concretos para trocar materiais, preparar aulas ou organizar uma formação. Os restantes professores não recebem convites automáticos.</p><button type="button" data-category="teachers">Escolher Professores</button></article>
 <article><h2>Grupos de trabalho</h2><p>Junta só as pessoas de um projeto: músicos, produtores ou outros profissionais. Combina tarefas e próximos passos sem publicar a conversa.</p><button type="button" data-category="professionals">Escolher Grupos de trabalho</button></article>
 </div>
 <section class="panel"><h2>Como funciona</h2><p>Quem cria o grupo convida uma pessoa de cada vez. O convite aparece apenas a quem o recebe. Só depois de aceitar é que a pessoa recebe e vê as novas mensagens; não vê o histórico anterior.</p><p>Podes recusar o convite, sair ou denunciar uma mensagem. Para receber convites, ativa «Receber mensagens» na tua <a href="/mensagens/">caixa de mensagens</a>. Os convites por aceitar expiram em 14 dias.</p></section>
 <p id="status" role="status" aria-live="polite"></p><p id="eligibility"></p>
 <form id="create" hidden><h2>Criar grupo</h2><label for="category">Categoria</label><select id="category" required><option value="classes">Turmas</option><option value="teachers">Professores</option><option value="professionals">Grupos de trabalho</option></select><label for="title">Nome do grupo</label><input id="title" maxlength="80" required placeholder="Ex.: Turma de Piano"><button>Criar grupo</button></form>
 <button id="reload" type="button">Atualizar grupos</button><h2>Convites recebidos</h2><div id="invites"></div><h2>Os teus grupos</h2><div id="groups"></div>
 <section id="conversation" hidden><h2 id="name" tabindex="-1"></h2><div id="actions"></div>
 <form id="invite" hidden><h3>Convidar uma pessoa</h3><label for="profile">Perfil a convidar</label><select id="profile" required></select><p class="small">Podes escolher alguém com quem já falaste ou uma das <a href="/perfis/editar/">correspondências do teu perfil</a>. A pessoa tem de permitir receber mensagens.</p><button>Enviar convite</button></form>
 <div id="messages" aria-live="polite"></div><form id="send"><label for="body">Mensagem para o grupo</label><textarea id="body" maxlength="2000" required></textarea><button>Enviar ao grupo</button></form></section>
 </main><script>${script}</script></body></html>`;
 return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'sha256-"+createHash('sha256').update(script).digest('base64')+"'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"}});
}
