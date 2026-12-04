(() => {
 'use strict';
 const data=window.b6lDiscovery,nav=document.querySelector('#b6l-find [data-home-paths]');
 if(!data||!nav)return;
 const root=document.createElement('section');root.className='b6l-guided';root.id='b6l-guided-choices';root.hidden=true;
 root.innerHTML='<p data-guide-intro></p><div class="b6l-guided-fields"><label><span data-guide-role></span><select data-role></select></label><label data-guide-instrument-label hidden><span data-guide-instrument></span><select data-instrument></select></label></div><p data-guide-note hidden></p><a class="b6l-guided-go"></a>';
 nav.after(root);
 const role=root.querySelector('[data-role]'),instrument=root.querySelector('[data-instrument]'),go=root.querySelector('.b6l-guided-go'),note=root.querySelector('[data-guide-note]');
 let mode='';
 const buttons=[...nav.querySelectorAll('a[data-guide-mode]')];
 function destination(){
  if(mode==='talent')return data.roles[role.value]?.[6]||'/concertos/artistas/';
  const q=new URLSearchParams();
  if(!role.value&&mode==='work'){
   const query=document.querySelector('#b6l-service-query, #b6l-find-input')?.value.trim().slice(0,100);
   if(query)q.set('q',query);
  }
  if(role.value)q.set('profissao',role.value);
  if(role.value==='musician'&&instrument.value)q.set('instrumento',instrument.value);
  return '/oportunidades/'+(q.size?'?'+q.toString():'')+'#public-opportunities';
 }
 function refresh(){
  const t=data.copy();
  for(const [i,el] of [...nav.querySelectorAll('[data-guided-copy]')].entries())el.textContent=t[i];
  root.querySelector('[data-guide-intro]').textContent=t[12];
  root.querySelector('[data-guide-role]').textContent=t[6];
  root.querySelector('[data-guide-instrument]').textContent=t[8];
  data.fill(role,data.roles,t[7],role.value);
  data.fill(instrument,data.instruments,t[9],instrument.value);
  root.querySelector('[data-guide-instrument-label]').hidden=mode!=='work'||role.value!=='musician';
  note.hidden=mode!=='talent'||role.value!=='musician';
  note.textContent=t[13];
  go.textContent=mode==='talent'?t[11]:t[10];go.href=destination();
  for(const a of buttons)a.setAttribute('aria-expanded',String(a.dataset.guideMode===mode));
 }
 for(const a of buttons){
  a.setAttribute('aria-controls',root.id);
  a.addEventListener('click',event=>{
   if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   event.preventDefault();
   const requested=a.dataset.guideMode;
   if(mode===requested){mode='';root.hidden=true;refresh();return}
   mode=requested;root.hidden=false;role.value='';instrument.value='';refresh();role.focus({preventScroll:true});
  });
 }
 role.addEventListener('change',()=>{instrument.value='';refresh()});
 instrument.addEventListener('change',()=>{go.href=destination()});
 document.querySelector('#b6l-service-query, #b6l-find-input')?.addEventListener('input',()=>{if(mode==='work')go.href=destination()});
 new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 refresh();
})();
