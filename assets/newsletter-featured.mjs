const disney=new Set(['www.disneycareers.com','join.disneycareers.com','jobs.disneycareers.com']);
const warner=new Set(['careers.wbd.com','www.wmg.com']);
const hollywood=new Set(['hollywood','west hollywood','north hollywood','los angeles','burbank']);
const labels={
 en:['Featured opportunities','See opportunity','Previous','Next','Pause','Resume','Apply by'],
 pt:['Oportunidades em destaque','Ver oportunidade','Anterior','Seguinte','Pausar','Retomar','Prazo'],
 es:['Oportunidades destacadas','Ver oportunidad','Anterior','Siguiente','Pausar','Reanudar','Plazo'],
 fr:['Opportunités à la une','Voir l’offre','Précédente','Suivante','Pause','Reprendre','Date limite'],
 de:['Ausgewählte Angebote','Angebot ansehen','Zurück','Weiter','Pausieren','Fortsetzen','Frist']
};
const display=value=>typeof value==='string'?value.trim().slice(0,190):'';
const accessCopy={
 pt:['Para ver a oferta completa e a ligação de candidatura: entrada profissional de 2,99 € (pagamento único) e PRO ativo.','Ver planos PRO'],
 en:['To see the full listing and application link: one-time professional entry fee of €2.99 and an active PRO plan.','See PRO plans'],
 es:['Para ver la oferta completa y el enlace de solicitud: cuota profesional única de 2,99 € y un plan PRO activo.','Ver planes PRO'],
 fr:['Pour voir l’offre complète et le lien de candidature : droit d’entrée unique de 2,99 € et abonnement PRO actif.','Voir les offres PRO'],
 de:['Vollständiges Angebot und Bewerbungslink: einmalige Aufnahmegebühr von 2,99 € und aktiver PRO-Tarif.','PRO-Tarife ansehen']
};
export function paidOpportunityPrompt(feed,row,lang){
 if(feed?.memberDetailsAvailable!==true||row?.memberAccess!=='pro')return null;
 return Object.hasOwn(accessCopy,lang)?accessCopy[lang]:accessCopy.en;
}


export function selectFeatured(feed,now=Date.now()){
 if(feed?.enabled!==true||!Array.isArray(feed.items))return [];
 const picked=[],seen=new Set();
 for(const item of feed.items){
  if(item?.verified!==true||typeof item.id!=='string'||!/^official-[a-z0-9-]{5,100}$/.test(item.id)||seen.has(item.id)||!(Date.parse(item.expiresAt)>now))continue;
  const title=display(item.title),source=display(item.source),city=display(item.city),country=display(item.country);
  if(!title||!source||!city||!country)continue;
  let brand='';
  const restricted=feed.memberDetailsAvailable===true&&item.memberAccess==='pro';
  if(restricted&&['Disney','Warner','Hollywood'].includes(item.featureBrand)&&!item.sourceUrl&&!item.description)brand=item.featureBrand;
  else if(!restricted){
   let url;try{url=new URL(item.sourceUrl);}catch{continue;}
   if(url.protocol!=='https:'||url.port||url.username||url.password)continue;
   if(disney.has(url.hostname)&&/\bdisney\b/i.test(source))brand='Disney';
   else if(warner.has(url.hostname)&&/\bwarner\b/i.test(source))brand='Warner';
   else if(item.countryCode==='US'&&hollywood.has(city.toLowerCase()))brand='Hollywood';
  }
  if(!brand)continue;
  seen.add(item.id);picked.push({id:item.id,title,source,city,country,brand,expiresAt:item.expiresAt,deadline:display(item.deadlineDate),memberAccess:restricted?'pro':null});
 }
 return picked;
}
function start(root){
 const q=x=>root.querySelector('[data-feature-'+x+']');
 const heading=q('heading'),brand=q('brand'),title=q('title'),where=q('where'),deadline=q('deadline'),link=q('link'),controls=q('controls'),previous=q('previous'),next=q('next'),pause=q('pause');
 if(!heading||!brand||!title||!where||!deadline||!link||!controls||!previous||!next||!pause)return;
 const media=window.matchMedia('(prefers-reduced-motion: reduce)');
 const note=document.createElement('p'), plans=document.createElement('a');
 note.hidden=true;plans.href='/#b6l-membership-preview';plans.hidden=true;
 link.after(note,plans);
 let chosen=[],index=0,stopped=media.matches,inside=false,feedState=null;
 function render(){
  const item=chosen[index], lang=(document.documentElement.lang||'en').split('-')[0];
  const t=Object.hasOwn(labels,lang)?labels[lang]:labels.en;
  root.hidden=!item;
  if(!item)return;
  heading.textContent=t[0];brand.textContent=item.brand;title.textContent=item.title;
  where.textContent=[item.city,item.country].join(' · ');
  deadline.textContent=t[6]+': '+(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(item.deadline)?item.deadline.split('-').reverse().join('/'):'');
  deadline.hidden=!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(item.deadline);
  const target=new URL('/oportunidades/ver/',location.origin);
  target.searchParams.set('id',item.id);
  link.href=target.href;link.textContent=t[1];
  const access=paidOpportunityPrompt(feedState,item,lang);
  note.hidden=!access;plans.hidden=!access;
  note.textContent=access?.[0]??'';plans.textContent=access?.[1]??'';
  controls.hidden=chosen.length<2;previous.textContent=t[2];next.textContent=t[3];pause.textContent=t[stopped?5:4];
 }
 const move=step=>{if(chosen.length){index=(index+step+chosen.length)%chosen.length;render();}};
 function expire(){
  const current=chosen[index]?.id, fresh=chosen.filter(x=>Date.parse(x.expiresAt)>Date.now());
  if(fresh.length!==chosen.length){chosen=fresh;index=Math.max(0,chosen.findIndex(x=>x.id===current));render();}
 }
 async function refresh(){
  try{
   const r=await fetch('/data/music-opportunities.json',{credentials:'omit',cache:'no-cache'});
   if(!r.ok)return;
   const current=chosen[index]?.id;
   feedState=await r.json();chosen=selectFeatured(feedState);index=Math.max(0,chosen.findIndex(x=>x.id===current));render();
  }catch{expire();}
 }
 next.addEventListener('click',()=>move(1));previous.addEventListener('click',()=>move(-1));
 pause.addEventListener('click',()=>{stopped=!stopped;render();});
 media.addEventListener('change',()=>{if(media.matches)stopped=true;render();});
 root.addEventListener('pointerenter',()=>{inside=true;});root.addEventListener('pointerleave',()=>{inside=false;});
 new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 window.setInterval(()=>{expire();if(chosen.length>1&&!document.hidden&&!stopped&&!inside&&!root.contains(document.activeElement))move(1);},8500);
 window.setInterval(refresh,300000);
 refresh();
}
if(typeof document!=='undefined'){
 const root=document.querySelector('[data-featured-opportunities]');
 if(root)start(root);
}
