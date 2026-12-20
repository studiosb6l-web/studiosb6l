import { LANGS, GENRES, MOODS, VOICES, readFilters, filtersLink, readPlaylist, playlistLink, playlistIds, filterCatalog, allowedPreview, fetchPublicCatalog } from './sync-model.mjs';

const keylist='heading intro playlist library about waiting unavailable previewWarning chooseLanguage genre mood voice bpmMin bpmMax durationMin durationMax oneStop any submit reset count none unverified play pause position add remove share copy copyDone copyFail selection empty rejected request rights master publisher author isrc ipi oneStopVerified invalid badAudio'.split(' ');
const strings={
 pt:'Biblioteca de sincronização|Filtra as prévias para encontrares música para cinema, televisão ou publicidade.|Playlist|Biblioteca|STUDIOSB6L · Cinema, TV e publicidade|Ainda não há prévias autorizadas nesta biblioteca. Entretanto, podes pedir ajuda com o teu projeto.|Não foi possível abrir o catálogo agora. Tenta novamente mais tarde.|As prévias reproduzidas no navegador podem ser gravadas. Isto não é DRM.|Escolher idioma|Género|Ambiente|Voz|BPM mínimo|BPM máximo|Duração mínima (s)|Duração máxima (s)|Só 100% One Stop|Todos|Aplicar filtros|Limpar filtros|Resultados|Nenhum resultado com estes filtros.|One Stop não confirmado|Reproduzir prévia|Pausar prévia|Posição na prévia|Adicionar à playlist|Retirar da playlist|Ligação da playlist|Copiar ligação|Ligação copiada.|Não foi possível copiar. Podes copiar a ligação abaixo.|Faixas selecionadas|Ainda não escolheste nenhuma prévia.|IDs desconhecidos ou indisponíveis foram ignorados.|Pedir licenciamento|Dados técnicos e direitos|Titular do master|Editora musical|Autor|ISRC|IPI|100% One Stop verificado|O mínimo não pode exceder o máximo.|Não foi possível reproduzir a prévia.',
 en:'Sync library|Filter previews to find music for film, television or advertising.|Playlist|Library|STUDIOSB6L · Film, television and advertising|There are no approved previews in this library yet. You can still ask us for help with your project.|The library could not be opened right now. Please try again later.|Browser playback can be recorded. This is not DRM.|Choose language|Genre|Mood|Voice|Minimum BPM|Maximum BPM|Minimum duration (s)|Maximum duration (s)|100% One Stop only|Any|Apply filters|Clear filters|Results|No results match these filters.|One Stop not confirmed|Play preview|Pause preview|Preview position|Add to playlist|Remove from playlist|Playlist link|Copy link|Link copied.|Could not copy. You can copy the link below.|Selected tracks|You haven’t selected any previews.|Unknown or unavailable IDs were ignored.|Request licensing|Technical and rights details|Master rights holder|Publisher|Author|ISRC|IPI|100% One Stop verified|The minimum cannot exceed the maximum.|The preview could not be played.',
 es:'Biblioteca de sincronización|Filtra las muestras para encontrar música para cine, televisión o publicidad.|Lista|Biblioteca|STUDIOSB6L · Cine, televisión y publicidad|Aún no hay muestras autorizadas en esta biblioteca. Si lo necesitas, puedes pedir ayuda con tu proyecto.|No se ha podido abrir el catálogo en este momento. Inténtalo más tarde.|Las muestras que se reproducen en el navegador se pueden grabar. Esto no es DRM.|Elegir idioma|Género|Ambiente|Voz|BPM mínimo|BPM máximo|Duración mínima (s)|Duración máxima (s)|Solo 100% One Stop|Todos|Aplicar filtros|Borrar filtros|Resultados|Ningún resultado coincide con estos filtros.|One Stop no confirmado|Reproducir muestra|Pausar muestra|Posición en la muestra|Añadir a la lista|Quitar de la lista|Enlace de la lista|Copiar enlace|Enlace copiado.|No se ha podido copiar. Puedes copiar el enlace de abajo.|Pistas seleccionadas|Todavía no has seleccionado ninguna muestra.|Se han ignorado los identificadores desconocidos o no disponibles.|Solicitar licencia|Datos técnicos y derechos|Titular de la grabación|Editorial musical|Autor|ISRC|IPI|100% One Stop verificado|El mínimo no puede superar el máximo.|No se ha podido reproducir la muestra.'
};
let catalog=[],unavailable=false;
try {catalog=await fetchPublicCatalog();} catch {unavailable=true;}
const listView=/^\/playlist\/(?:index\.html)?$/.test(location.pathname);
const params=new URLSearchParams(location.search);
const filters=readFilters(params);
const availability=readPlaylist(params,catalog);
let selection=availability.ids;
let lang=filters.lang;
const UI=()=>Object.fromEntries(strings[lang].split('|').map((v,i)=>[keylist[i],v]));
const choices={
 pt:['Orquestral','Indie rock','Samba','Ambiental','Épico','Íntimo','Esperançoso','Tenso','Com voz','Instrumental'],
 en:['Orchestral','Indie rock','Samba','Ambient','Epic','Intimate','Hopeful','Tense','Vocal','Instrumental'],
 es:['Orquestal','Indie rock','Samba','Ambient','Épico','Íntimo','Esperanzador','Tenso','Con voz','Instrumental']
};
const labels=()=>Object.fromEntries([...GENRES,...MOODS,...VOICES].map((k,i)=>[k,choices[lang][i]]));
const get=s=>document.querySelector(s);
const el=(tag,attrs={},text='')=>{
 const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
 n.textContent=text;return n;
};
const linked=(url,text,css='')=>el('a',{href:url,class:css},text);
const button=(text,action,attrs={})=>{const b=el('button',{type:'button',...attrs},text);b.addEventListener('click',action);return b;};
const time=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
const audio=new Audio();
audio.preload='none';
let playing=null;
let active=null;
const playerState=new Map();
function refreshPlayerUi() {
 const t=UI();
 for(const [id,p] of playerState) {
  const running=playing===id&&!audio.paused;
  p.action.textContent=running?t.pause:t.play;
  p.slider.disabled=playing!==id||!Number.isFinite(audio.duration);
  if(!p.slider.disabled) {
   p.slider.max=audio.duration;
   p.slider.value=audio.currentTime;
   p.clock.textContent=time(audio.currentTime)+' / '+time(audio.duration);
  }
 }
}
for(const event of ['timeupdate','pause','play','ended','loadedmetadata']) audio.addEventListener(event,refreshPlayerUi);
audio.addEventListener('error',()=>{if(active)active.textContent=UI().badAudio;refreshPlayerUi();});
function play(track,status) {
 if(!allowedPreview(track.id,track.preview))return;
 active=status;
 status.textContent='';
 if(playing===track.id&&!audio.paused) {audio.pause();return;}
 if(playing!==track.id) {
  if(playing&&playerState.has(playing)) {
   const old=playerState.get(playing);old.slider.value=0;old.clock.textContent='0:00 / –';
  }
  audio.pause();
  audio.src=track.preview;
  playing=track.id;
 }
 audio.play().catch(error=>{if(error?.name!=='AbortError'&&playing===track.id)status.textContent=UI().badAudio;});
}
function libraryURL(){
 const url=new URL(filtersLink({...filters,lang}),location.origin);
 const p=new URL(playlistLink(selection,catalog,lang),location.origin).searchParams;
 if(p.has('tracks'))url.searchParams.set('tracks',p.get('tracks'));
 return url.pathname+url.search;
}
function writeState() {
 const path=listView?playlistLink(selection,catalog,lang):libraryURL();
 history.replaceState(null,'',path);
}
function picker(text,id,options,value) {
 const label=el('label',{class:'field'},text);
 const select=el('select',{id,name:id});
 for(const [val,name] of options)select.append(el('option',{value:val},name));
 select.value=value;
 label.append(select);
 return [label,select];
}
function renderHeader() {
 const t=UI();
 document.documentElement.lang=lang;
 document.title=(listView?t.playlist:t.heading)+' | STUDIOSB6L';
 const nav=get('#menu');
 const [label,select]=picker(t.chooseLanguage,'locale',LANGS.map(l=>[l,{pt:'Português',en:'English',es:'Español'}[l]]),lang);
 select.addEventListener('change',()=>{lang=select.value;writeState();render();});
 nav.replaceChildren(linked(libraryURL(),t.library,listView?'':'active'),
   linked(playlistLink(selection,catalog,lang),t.playlist+' ('+selection.length+')',listView?'active':''),label);
 get('#hero').replaceChildren(el('p',{class:'eyebrow'},t.about),
   el('h1',{},listView?t.playlist:t.heading),el('p',{},t.intro),el('p',{class:'dim'},t.previewWarning),
   linked('/film-tv-music-licensing.html?lang='+lang,t.request,'cta'));
}
function form() {
 const t=UI(), names=labels();
 const container=el('form',{id:'filters',class:'panel filter'});
 for(const [key,allowed] of [['genre',GENRES],['mood',MOODS],['voice',VOICES]]) {
  const [label]=picker(t[key],key,[['',t.any],...allowed.map(k=>[k,names[k]])],filters[key]);
  container.append(label);
 }
 for(const [key,max] of [['bpmMin',400],['bpmMax',400],['durationMin',3600],['durationMax',3600]]) {
  const label=el('label',{class:'field'},t[key]);
  const input=el('input',{type:'number',inputmode:'numeric',id:key,name:key,min:1,max,step:1,value:filters[key]??''});
  label.append(input);
  container.append(label);
 }
 const one=el('label',{class:'option'},t.oneStop);
 const checkbox=el('input',{type:'checkbox',name:'oneStop',value:1});
 checkbox.checked=filters.oneStop;
 one.prepend(checkbox);
 container.append(one,el('button',{type:'submit'},t.submit),
   button(t.reset,()=>{Object.assign(filters,readFilters('lang='+lang));writeState();render();}));
 const error=el('p',{role:'alert',class:'status'});
 container.append(error);
 container.addEventListener('submit',e=>{
  e.preventDefault();
  const next=readFilters(new URLSearchParams(new FormData(container)));
  if((next.bpmMin!==null&&next.bpmMax!==null&&next.bpmMin>next.bpmMax)||
     (next.durationMin!==null&&next.durationMax!==null&&next.durationMin>next.durationMax)) {error.textContent=t.invalid;return;}
  Object.assign(filters,next,{lang});
  writeState();render();
 });
 return container;
}
function rights(t,track) {
 const r=el('details',{},'');
 r.append(el('summary',{},t.rights));
 const dl=el('dl');
 for(const [field,key] of [['masterHolder','master'],['publisher','publisher'],['author','author'],['isrc','isrc'],['ipi','ipi']]) {
  if(track[field])dl.append(el('dt',{},t[key]),el('dd',{},track[field]));
 }
 if(dl.children.length)r.append(dl);
 r.append(el('p',{class:'dim'},track.oneStop?t.oneStopVerified:t.unverified));
 return r;
}
function renderCards() {
 const t=UI(), names=labels();
 let items;
 if(listView) items=selection.map(id=>catalog.find(x=>x.id===id)).filter(Boolean);
 else items=filterCatalog(catalog,filters);
 const section=get('#results');
 const cards=el('div',{class:'cards'});
 const headline=el('h2',{},(listView?t.selection:t.count)+' · '+items.length);
 const invalid=listView&&params.has('tracks')&&availability.ids.length!==((params.get('tracks')||'').split(',').filter(Boolean).length);
 section.replaceChildren(headline);
 if(invalid)section.append(el('p',{class:'notice'},t.rejected));
 if(!items.length)section.append(el('p',{class:'panel'},unavailable?t.unavailable:!catalog.length?t.waiting:listView?t.empty:t.none));
 playerState.clear();
 for(const track of items) {
  const card=el('article',{class:'panel card'});
  card.append(el('p',{class:'badge'},track.oneStop?t.oneStopVerified:t.unverified),
   el('h3',{},track.title),
   el('p',{class:'dim'},[names[track.genre],names[track.mood],names[track.voice],track.bpm+' BPM',time(track.duration)].join(' · ')));
  const status=el('p',{role:'status',class:'status'});
  const action=button(t.play,()=>play(track,status),{'data-play':track.id});
  const slider=el('input',{type:'range',min:0,max:track.duration,step:0.1,value:0,disabled:'','aria-label':t.position});
  slider.addEventListener('input',()=>{if(playing===track.id&&Number.isFinite(audio.duration))audio.currentTime=Number(slider.value);});
  const clock=el('span',{class:'clock'},'0:00 / –');
  const controls=el('div',{class:'actions'});
  const chosen=selection.includes(track.id);
  const select=button(chosen?t.remove:t.add,()=>{
   selection=playlistIds(chosen?selection.filter(id=>id!==track.id):[...selection,track.id],catalog);
   writeState();render();
   get('[data-select="'+track.id+'"]')?.focus();
  },{'aria-pressed':String(chosen),'data-select':track.id});
  controls.append(action,select);
  playerState.set(track.id,{action,slider,clock,duration:track.duration});
  card.append(controls,slider,clock,status,rights(t,track));cards.append(card);
 }
 if(items.length)section.append(cards);
 refreshPlayerUi();
}
function renderShare() {
 const t=UI();
 const share=get('#share');
 if(!selection.length){share.hidden=true;return;}
 share.hidden=false;
 const url=new URL(playlistLink(selection,catalog,lang),location.origin).href;
 const status=el('p',{role:'status',class:'status'});
 const link=el('input',{readonly:'',type:'text',value:url,id:'playlist-link'});
 const copy=button(t.copy,async ()=>{
  try{await navigator.clipboard.writeText(url);status.textContent=t.copyDone;}
  catch{link.focus();link.select();status.textContent=t.copyFail;}
 });
 share.replaceChildren(el('label',{for:'playlist-link'},t.share),link,copy,status);
}
function render(){
 renderHeader();
 get('#filterHost').replaceChildren(...(listView?[]:[form()]));
 get('header .brand').href='/?lang='+lang;
 renderCards();renderShare();
}
render();
