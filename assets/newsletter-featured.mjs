const disney=new Set(['www.disneycareers.com','join.disneycareers.com','jobs.disneycareers.com']);
const warner=new Set(['careers.wbd.com','www.wmg.com']);
const universal=new Set(['jobs.universalparks.com','www.nbcunicareers.com','www.universalstudioshollywood.com']);
const fox=new Set(['www.foxcareers.com','foxcareers.com']);
const bbc=new Set(['careers.bbc.co.uk','careers.bbc.com']);
const ROTATION_INTERVAL_MS=5000;
const order=['Disney','Warner','Hollywood','Universal','FOX','BBC'];
const hollywood=new Set(['hollywood','west hollywood','north hollywood','los angeles','burbank']);
const labels={
 en:['Featured opportunities','To apply for this and other opportunities, subscribe to PRO.','Previous','Next','Pause','Resume','Apply by'],
 pt:['Oportunidades em destaque','Para concorrer a esta e a outras oportunidades, subscreva o plano PRO.','Anterior','Seguinte','Pausar','Retomar','Prazo'],
 es:['Oportunidades destacadas','Para postularte a esta y otras oportunidades, suscríbete al plan PRO.','Anterior','Siguiente','Pausar','Reanudar','Plazo'],
 fr:['Opportunités à la une','Pour en savoir plus sur cette annonce, abonnez-vous au forfait PRO.','Précédente','Suivante','Pause','Reprendre','Date limite'],
 de:['Ausgewählte Angebote','Abonnieren Sie den PRO-Tarif, um mehr über dieses Angebot zu erfahren.','Zurück','Weiter','Pausieren','Fortsetzen','Frist']
};
const display=value=>typeof value==='string'?value.trim().slice(0,190):'';

export function selectFeatured(feed,now=Date.now()){
 if(feed?.enabled!==true||!Array.isArray(feed.items))return [];
 const picked=[],seen=new Set();
 for(const item of feed.items){
  if(item?.verified!==true||typeof item.id!=='string'||!/^official-[a-z0-9-]{5,100}$/.test(item.id)||seen.has(item.id)||!(Date.parse(item.expiresAt)>now))continue;
  const title=display(item.title),source=display(item.source),city=display(item.city),country=display(item.country);
  if(!title||!source||!city||!country)continue;
  let url;try{url=new URL(item.sourceOrigin||item.sourceUrl);}catch{continue;}
  if((item.sourceOrigin&&item.sourceOrigin!==url.origin)||url.protocol!=='https:'||url.port||url.username||url.password)continue;
  let brand='';
  if(disney.has(url.hostname)&&/\bdisney\b/i.test(source))brand='Disney';
  else if(warner.has(url.hostname)&&/\bwarner\b/i.test(source))brand='Warner';
  else if(universal.has(url.hostname)&&/\buniversal\b/i.test(source))brand='Universal';
  else if(fox.has(url.hostname)&&/\bfox\b/i.test(source))brand='FOX';
  else if(bbc.has(url.hostname)&&/\bbbc\b/i.test(source))brand='BBC';
  else if(item.countryCode==='US'&&hollywood.has(city.toLowerCase()))brand='Hollywood';
  if(!brand)continue;
  seen.add(item.id);picked.push({id:item.id,title,source,city,country,brand,expiresAt:item.expiresAt,deadline:display(item.deadlineDate)});
 }
 return picked;
}
// Give each brand one turn per cycle, even when one has more listings.
export function buildFeaturedRotation(items){
 const groups=order
  .map(brand=>items.filter(item=>item.brand===brand)).filter(group=>group.length);
 const rounds=Math.max(0,...groups.map(group=>group.length));
 return Array.from({length:rounds},(_,round)=>groups.map(group=>group[round%group.length])).flat();
}
function start(root){
 const q=x=>root.querySelector('[data-feature-'+x+']');
 const heading=q('heading'),brand=q('brand'),title=q('title'),where=q('where'),deadline=q('deadline'),link=q('link'),controls=q('controls'),previous=q('previous'),next=q('next'),pause=q('pause');
 if(!heading||!brand||!title||!where||!deadline||!link||!controls||!previous||!next||!pause)return;
 const media=window.matchMedia('(prefers-reduced-motion: reduce)');
 let eligible=[],chosen=[],index=0,stopped=media.matches,inside=false;
 function update(items){
  const current=chosen[index]?.id;eligible=items;chosen=buildFeaturedRotation(eligible);
  const existing=chosen[index]?.id===current?index:chosen.findIndex(item=>item.id===current);
  index=Math.max(0,existing);render();
 }
 function render(){
  const item=chosen[index], lang=(document.documentElement.lang||'en').split('-')[0];
  const t=Object.hasOwn(labels,lang)?labels[lang]:labels.en;
  root.hidden=!item;
  if(!item)return;
  heading.textContent=t[0];brand.textContent=item.brand;title.textContent=globalThis.b6lOpportunityTitle?.(item,lang)??item.title;
  where.textContent=[item.city,item.country].join(' · ');
  deadline.textContent=t[6]+': '+(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(item.deadline)?item.deadline.split('-').reverse().join('/'):'');
  deadline.hidden=!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(item.deadline);
  const target=new URL('/conta/?plan=PRO&period=monthly#registration-panel',location.origin);
  target.searchParams.set('lang',Object.hasOwn(labels,lang)?lang:'en');
  link.href=target.href;link.textContent=t[1];
  controls.hidden=chosen.length<2;previous.textContent=t[2];next.textContent=t[3];pause.textContent=t[stopped?5:4];
 }
 const move=step=>{if(chosen.length){index=(index+step+chosen.length)%chosen.length;render();}};
 function expire(){
  const fresh=eligible.filter(x=>Date.parse(x.expiresAt)>Date.now());
  if(fresh.length!==eligible.length)update(fresh);
 }
 async function refresh(){
  try{
   const r=await fetch('/data/music-opportunities.json',{credentials:'omit',cache:'no-cache'});
   if(!r.ok)return;
   update(selectFeatured(await r.json()));
  }catch{expire();}
 }
 next.addEventListener('click',()=>move(1));previous.addEventListener('click',()=>move(-1));
 pause.addEventListener('click',()=>{stopped=!stopped;render();});
 media.addEventListener('change',()=>{if(media.matches)stopped=true;render();});
 root.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse')inside=true;});root.addEventListener('pointerleave',()=>{inside=false;});
 new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 window.setInterval(refresh,300000);
 refresh().then(()=>{
  window.setInterval(()=>{expire();if(chosen.length>1&&!document.hidden&&!stopped&&!inside&&!root.contains(document.activeElement))move(1);},ROTATION_INTERVAL_MS);
 });
}
if(typeof document!=='undefined'){
 const root=document.querySelector('[data-featured-opportunities]');
 if(root)start(root);
}

// The festival record remains visible even if the live opportunities feed is empty.
if(typeof document!=='undefined'){
 const festivals=document.getElementById?.('film-festival-submissions');
 if(festivals){
  const copy={en:['Film festival submissions','Submitted for consideration'],pt:['Submissões a festivais de cinema','Submetidas para avaliação'],es:['Candidaturas a festivales de cine','Presentadas para evaluación'],fr:['Candidatures à des festivals de cinéma','Soumises pour examen'],de:['Einreichungen bei Filmfestivals','Zur Prüfung eingereicht']};
  const heading=festivals.querySelector('h2'),status=festivals.querySelector('[data-film-submission-status]');
  const render=()=>{
   const lang=(document.documentElement.lang||'en').split('-')[0];
   [heading.textContent,status.textContent]=Object.hasOwn(copy,lang)?copy[lang]:copy.en;
  };
  render();
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 }
}
