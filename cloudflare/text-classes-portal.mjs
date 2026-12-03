function mountTextClasses(){
 const root=document.getElementById('classes'),status=document.getElementById('status');
 function add(parent,tag,text){
  const node=document.createElement(tag);if(text!==undefined)node.textContent=text;parent.append(node);return node;
 }
 async function request(data){
  const result=await fetch('/api/text-classes',{credentials:'same-origin',cache:'no-store',...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
  const body=await result.json();
  if(!result.ok||body.success!==true)throw Error(body.error||'Ação indisponível.');
  return body;
 }
 function form(parent,action,fields,fixed,buttonText){
  const node=add(parent,'form');
  for(const [name,label,max,multiple] of fields){
   const wrapper=add(node,'label',label),input=add(wrapper,multiple?'textarea':'input');
   input.name=name;input.required=true;input.maxLength=max;
  }
  const button=add(node,'button',buttonText);button.type='submit';
  node.addEventListener('submit',async e=>{
   e.preventDefault();button.disabled=true;
   try{await request({action,...Object.fromEntries(new FormData(node)),...fixed});await load();status.textContent='Guardado.';}
   catch(error){status.textContent=error.message;}finally{button.disabled=false;}
  });
 }
 async function load(){
  const data=await request();root.replaceChildren();
  if(data.learner){
   add(root,'h2','As minhas aulas');
   if(data.profileId){add(root,'p','Código do teu perfil para partilhares com o formador:');add(root,'code',data.profileId);}
   else add(root,'p','Para seres selecionado, cria primeiro a tua ficha profissional.');
   if(!data.received.length)add(root,'p','Ainda não tens aulas atribuídas.');
   for(const a of data.received){
    const c=add(root,'section');add(c,'h3',a.title);add(c,'p',a.lesson);add(c,'h4','Exercício');add(c,'p',a.exercise);
    if(!a.answer)form(c,'answer',[['answer','A tua resposta',2000,true]],{assignmentId:a.id},'Entregar resposta');
    else{add(c,'h4','A tua resposta');add(c,'p',a.answer);add(c,'h4','Correção');add(c,'p',a.feedback||'À espera de correção.');}
   }
  }
  if(data.teacher){
   add(root,'h2','Área do formador');
   form(root,'create',[['title','Título',100,false],['lesson','Lição',4000,true],['exercise','Exercício',2000,true]],{},'Criar aula');
   for(const m of data.modules){
    const c=add(root,'section');add(c,'h3',m.title);add(c,'p',m.lesson);add(c,'p',m.exercise);
    form(c,'assign',[['profileId','Código do perfil do aluno',36,false]],{lessonId:m.id},'Atribuir aula');
   }
   add(root,'h3','Respostas e acessos');
   if(!data.review.length)add(root,'p','Ainda não atribuíste aulas.');
   for(const a of data.review){
    const c=add(root,'section');add(c,'h4',a.title);
    if(a.profileId){add(c,'p','Perfil do aluno');add(c,'code',a.profileId);}
    add(c,'p',a.answer||'À espera da resposta do aluno.');
    if(a.answer&&!a.feedback)form(c,'feedback',[['feedback','Correção',2000,true]],{assignmentId:a.id},'Guardar correção');
    else if(a.feedback)add(c,'p',a.feedback);
    form(c,'revoke',[],{assignmentId:a.id},'Retirar acesso');
   }
  }
 }
 load().catch(error=>{status.textContent=error.message;root.replaceChildren();});
}
export function textClassesPortal(){
 const nonce=crypto.randomUUID().replace(/-/g,'');
 return new Response(`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Aulas por texto | STUDIOSB6L</title><style>*{box-sizing:border-box}body{margin:0;background:#0a1019;color:#f4f0e8;font:17px/1.6 system-ui,sans-serif}main{max-width:760px;margin:auto;padding:20px}a,h1,h2{color:#e1bf78}section{margin:16px 0;border:1px solid #75623b;border-radius:12px;background:#142337;padding:16px}label{display:block;margin:12px 0}input,textarea,button{font:inherit;padding:10px;border-radius:6px}input,textarea{display:block;width:100%;margin-top:5px;border:1px solid #97835d;background:#0b1828;color:#fff}textarea{min-height:110px}button{background:#e1bf78;color:#111b2a;border:none;cursor:pointer;margin-top:8px}p,code{overflow-wrap:anywhere;white-space:pre-wrap}button:focus-visible,input:focus-visible,textarea:focus-visible,a:focus-visible{outline:2px solid #fff;outline-offset:3px}</style></head><body><main><a href="/conta/">A minha conta</a><h1>Aulas por texto</h1><p>Lições, exercícios e correções privadas, sem vídeo nem anexos.</p><p id="status" role="status" aria-live="polite"></p><div id="classes"></div></main><script nonce="${nonce}">(${mountTextClasses.toString()})();</script></body></html>`,{headers:{
  'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
 }});
}
