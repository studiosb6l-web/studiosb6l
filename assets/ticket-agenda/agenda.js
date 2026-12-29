(()=>{
'use strict';
const qs=new URLSearchParams(location.search);const agendaMode=!!document.getElementById('b6l-ticket-agenda');
const supported=['en','es','pt','fr','de','ja','zh','ar','ru','uk'];
const x={
en:['Concerts & shows','France','Spain','Affiliate links. Purchases take place on the official ticket seller’s site. STUDIOS B6L may earn a commission.','Search by show, city or venue','All cities','All categories','All dates','Concerts','Opera','Festivals','Theatre','Dance & ballet','Live shows','See dates and buy tickets','Browse all tickets at the official seller','Loading catalogue…','No matching listings. Try another filter.','Previous','Next','Catalogue updated','Browse the official seller for the latest availability, dates and prices.','Featured shows','Previous poster','Next poster','Pause','Play','View the full agenda','results','Home','Choose date','Selected editorial highlights · paid affiliate links','Listing temporarily unavailable. Browse the official seller instead.'],
pt:['Concertos e espetáculos','França','Espanha','Ligações de afiliado. A compra é feita na bilheteira oficial. A STUDIOS B6L pode receber uma comissão.','Pesquisar espetáculo, cidade ou sala','Todas as cidades','Todas as categorias','Todas as datas','Concertos','Ópera','Festivais','Teatro','Dança e ballet','Espetáculos','Ver datas e comprar bilhetes','Ver todos os bilhetes na bilheteira oficial','A carregar catálogo…','Sem resultados. Experimenta outros filtros.','Anterior','Seguinte','Catálogo atualizado','Confirma disponibilidade, datas e preços na bilheteira oficial.','Cartazes em destaque','Cartaz anterior','Cartaz seguinte','Pausar','Reproduzir','Ver agenda completa','resultados','Início','Escolher data','Seleção editorial · publicidade com ligações de afiliado','Catálogo temporariamente indisponível. Consulta a bilheteira oficial.'],
es:['Conciertos y espectáculos','Francia','España','Enlaces de afiliado. La compra se realiza en la taquilla oficial. STUDIOS B6L puede recibir una comisión.','Buscar espectáculo, ciudad o recinto','Todas las ciudades','Todas las categorías','Todas las fechas','Conciertos','Ópera','Festivales','Teatro','Danza y ballet','Espectáculos','Ver fechas y comprar entradas','Ver todas las entradas en la taquilla oficial','Cargando catálogo…','Sin resultados. Prueba otros filtros.','Anterior','Siguiente','Catálogo actualizado','Confirma disponibilidad, fechas y precios en la taquilla oficial.','Carteles destacados','Cartel anterior','Cartel siguiente','Pausar','Reproducir','Ver agenda completa','resultados','Inicio','Elegir fecha','Selección editorial · publicidad con enlaces de afiliado','Catálogo temporalmente no disponible. Consulta la taquilla oficial.'],
fr:['Concerts et spectacles','France','Espagne','Liens affiliés. Achetez auprès de la billetterie officielle. STUDIOS B6L peut percevoir une commission.','Rechercher un spectacle, une ville ou une salle','Toutes les villes','Toutes les catégories','Toutes les dates','Concerts','Opéra','Festivals','Théâtre','Danse et ballet','Spectacles','Voir les dates et acheter','Tous les billets chez le vendeur officiel','Chargement du catalogue…','Aucun résultat. Essayez d’autres filtres.','Précédent','Suivant','Catalogue mis à jour','Vérifiez les dates, les prix et les disponibilités auprès du vendeur officiel.','Affiches à la une','Affiche précédente','Affiche suivante','Pause','Lecture','Voir tout l’agenda','résultats','Accueil','Choisir une date','Sélection éditoriale · liens affiliés publicitaires','Catalogue momentanément indisponible. Consultez la billetterie officielle.']
};
const norm=s=>(s||'').normalize('NFD').replace(/\p{Mark}+/gu,'').toLowerCase();
const lang=()=>{let m;try{m=localStorage.getItem('b6l-language-manual')}catch{};return (agendaMode?[qs.get('lang'),m,'en']:[document.documentElement.lang,qs.get('lang'),m,'en']).find(v=>supported.includes(v))||'en'};
let l=lang(),t=x[l]||x.en;
const text=(el,s)=>{el.textContent=s;return el};
const tag=(name,s,cl)=>{const a=document.createElement(name);if(s!==undefined)a.textContent=s;if(cl)a.className=cl;return a;};
const merchant={fr:'12494',es:'13034'}, partner={fr:'Fnac Spectacles',es:'El Corte Inglés Entradas'};
const official={fr:'https://www.awin1.com/cread.php?awinmid=12494&awinaffid=3158400&clickref=b6l-agenda-fr&ued=https%3A%2F%2Fwww.fnacspectacles.com%2F',es:'https://www.awin1.com/cread.php?awinmid=13034&awinaffid=3158400&clickref=b6l-agenda-es&ued=https%3A%2F%2Fwww.elcorteingles.es%2Fentradas%2F'};
const dataPath='/assets/ticket-agenda/data/';
const allowedImageHosts=new Set(['www.fnacspectacles.com','ecientradasproprofd-asf0hegvb5f9aegc.a03.azurefd.net','d2cyzdatssrhg7.cloudfront.net','cache-c.koobin.com','firebasestorage.googleapis.com','d6nyjyl7nxuzf.cloudfront.net','s3.amazonaws.com','es.entradas.plus','cdn.janto.es']);
function imgURL(s){try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&allowedImageHosts.has(u.hostname)?u.href:''}catch{return ''}}
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function dateLabel(s){try{return new Intl.DateTimeFormat(l,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'))}catch{return s}}
function buy(c,p){const country=c==='fr'?'fr':'es';if(!/^\d{1,20}$/.test(String(p)))return official[country];const u=new URL('https://www.awin1.com/pclick.php');u.searchParams.set('p',String(p));u.searchParams.set('a','3158400');u.searchParams.set('m',merchant[country]);return u.href;}
function adLink(label,href,cl){const a=tag('a',label,cl);a.href=href;a.rel='sponsored noopener noreferrer';a.target='_blank';return a}
function agendaHref(c){const u=new URL('/concertos/',location.origin);u.searchParams.set('country',c==='fr'?'fr':'es');u.searchParams.set('lang',supported.includes(l)?l:'en');u.hash='pesquisar';return u.href;}
function image(v){const img=tag('img');const url=imgURL(v.i);img.alt='';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';if(url)img.src=url;else img.hidden=true;img.onerror=()=>{img.hidden=true};return img}
const genres=['concert','opera','festival','theatre','dance','show'];
function category(k){return t[8+genres.indexOf(k)]||t[13]}
const updateCopy=()=>{l=lang();t=x[l]||x.en;document.querySelectorAll('[data-agenda-copy]').forEach(e=>text(e,t[+e.dataset.agendaCopy]));for(const a of document.querySelectorAll('#b6l-ticket-links a[href^="/concertos/"]')){const u=new URL(a.href);u.searchParams.set('lang',l);if(u.origin===location.origin&&/^https?:$/.test(u.protocol))a.href=u.href;}}
new MutationObserver(updateCopy).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});updateCopy();
const agenda=document.getElementById('b6l-ticket-agenda');
if(agenda){
 document.documentElement.lang=l;document.title=t[0]+' | STUDIOSB6L';
 let c=qs.get('country')==='fr'?'fr':'es', e=[], results=[], page=0, seq=0, manifest;const limit=24;
 const select=document.getElementById('ticket-country'),q=document.getElementById('ticket-query'),city=document.getElementById('ticket-city'),gen=document.getElementById('ticket-genre'),month=document.getElementById('ticket-month'),list=document.getElementById('ticket-results'),info=document.getElementById('ticket-status'),prev=document.getElementById('ticket-prev'),next=document.getElementById('ticket-next'),all=document.getElementById('ticket-all');const langs=document.getElementById('ticket-language');
 const option=(value,label)=>Object.assign(tag('option',label),{value});
 select.append(option('fr',t[1]),option('es',t[2]));select.value=c; q.placeholder=t[4];q.setAttribute('aria-label',t[4]);
 city.setAttribute('aria-label',t[5]);gen.setAttribute('aria-label',t[6]);month.setAttribute('aria-label',t[7]);select.setAttribute('aria-label',t[0]);langs.setAttribute('aria-label','Language');
 for(const code of supported)langs.append(option(code,code.toUpperCase()));langs.value=l;
 langs.onchange=()=>{const u=new URL(location.href);u.searchParams.set('lang',langs.value);try{localStorage.setItem('b6l-language-manual',langs.value)}catch{};location.href=u.href;};
 gen.append(option('',t[6]),...genres.map(k=>option(k,category(k))));
 const reset=()=>{page=0;search()};
 function search(){const term=norm(q.value.trim()),todayKey=today();results=[];for(const v of e){
 if(city.value&&v.c!==city.value||gen.value&&v.k!==gen.value||term&&!norm([v.n,v.c,v.v].join(' ')).includes(term))continue;
 const session=v.d.filter(d=>d[0]>=todayKey&&(!month.value||d[0].startsWith(month.value)));if(session.length)results.push([v,session]);
 }results.sort((a,b)=>a[1][0][0].localeCompare(b[1][0][0])||a[0].n.localeCompare(b[0].n));render();}
 function render(){list.replaceChildren();if(!results.length){info.textContent=t[17];prev.disabled=next.disabled=true;return}
 info.textContent=new Intl.NumberFormat(l).format(results.length)+' '+t[28]+' · '+partner[c];for(const [v,ds] of results.slice(page*limit,(page+1)*limit)){
 const card=tag('article',undefined,'ticket-event');card.append(image(v));const body=tag('div',undefined,'ticket-event-body');body.append(tag('p',category(v.k),'ticket-kicker'),tag('h3',v.n),tag('p',v.c+' · '+v.v));const a=adLink(t[14],buy(c,ds[0][1]),'ticket-buy');
 if(ds.length>1){const dates=tag('select');dates.setAttribute('aria-label',t[30]);for(const d of ds)dates.append(option(d[1],dateLabel(d[0])));dates.onchange=()=>a.href=buy(c,dates.value);body.append(dates)}else body.append(tag('p',dateLabel(ds[0][0])));body.append(a);card.append(body);list.append(card)}
 prev.disabled=page===0;next.disabled=(page+1)*limit>=results.length;
 document.getElementById('ticket-page').textContent=(page+1)+' / '+Math.ceil(results.length/limit);
 }
 async function shard(f){if(!/^(fr|es)-\d+\.json\.gz$/.test(f))throw Error('Unexpected feed file');const r=await fetch(dataPath+f,{credentials:'omit',cache:'no-cache'});if(!r.ok)throw Error('Unavailable');const a=await r.arrayBuffer(),bytes=new Uint8Array(a);let str;if(bytes[0]===31&&bytes[1]===139){if(!('DecompressionStream'in window))throw Error('Unsupported compression');str=await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).text();}else str=new TextDecoder().decode(a);const rows=JSON.parse(str);if(!Array.isArray(rows))throw Error('Invalid feed');return rows;}
 async function load(){const id=++seq,country=c;all.href=official[c];all.textContent=t[15]+' · '+partner[c];list.replaceChildren();info.textContent=t[16];prev.disabled=next.disabled=true;city.replaceChildren(option('',t[5]));month.replaceChildren(option('',t[7]));page=0;e=[];try{
 const r=await fetch(dataPath+'manifest.json',{credentials:'omit',cache:'no-cache'});if(!r.ok)throw Error('Feed unavailable');manifest=await r.json();if(!manifest.countries[country])throw Error('Unknown country');
 const rows=(await Promise.all(manifest.countries[country].files.map(shard))).flat();if(id!==seq)return;e=rows.filter(v=>Array.isArray(v.d)&&v.d.length&&typeof v.n==='string'&&typeof v.c==='string'&&typeof v.v==='string'&&genres.includes(v.k));document.getElementById('ticket-freshness').textContent=t[20]+': '+dateLabel(manifest.updated)+'. '+t[21];
 const ci=[...new Set(e.map(v=>v.c))].sort((a,b)=>a.localeCompare(b,l));for(const v of ci)city.append(option(v,v));
 const ms=[...new Set(e.flatMap(v=>v.d.filter(d=>d[0]>=today()).map(d=>d[0].slice(0,7))))].sort();for(const m of ms)month.append(option(m,new Intl.DateTimeFormat(l,{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01T00:00:00Z'))));
 const initial=qs.get('city');if(initial&&ci.includes(initial))city.value=initial;search();
 }catch{if(id===seq){info.textContent=t[32];list.replaceChildren();}}}
 select.onchange=()=>{c=select.value;q.value='';gen.value='';const u=new URL(location.href);u.searchParams.set('country',c);u.searchParams.delete('city');history.replaceState(null,'',u.href);load();};
 q.oninput=reset;city.onchange=reset;gen.onchange=reset;month.onchange=reset;
 prev.onclick=()=>{if(page>0){page--;render();info.scrollIntoView({block:'start'});}};next.onclick=()=>{if((page+1)*limit<results.length){page++;render();info.scrollIntoView({block:'start'});}};load();
}
const highlights=document.getElementById('b6l-ticket-highlights');
if(highlights){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let active=!reduced.matches,visible=false,controllers=[];
 const root=highlights.querySelector('[data-highlight-grid]');
 function halt(){for(const c of controllers)c.stop();}
 function start(){if(active&&visible)for(const c of controllers)c.start();}
 function panel(country,events){const box=tag('article',undefined,'highlight-card');box.dataset.country=country;const title=tag('h3',country==='fr'?t[1]:t[2]);const content=tag('div',undefined,'highlight-current');const controls=tag('div',undefined,'highlight-controls');const left=tag('button','‹');left.type='button';left.setAttribute('aria-label',t[23]);const right=tag('button','›');right.type='button';right.setAttribute('aria-label',t[24]);const pos=tag('span');const all=tag('a',t[27],'highlight-all');all.href=agendaHref(country);
 let idx=0,timer;
 function render(){const row=events[idx];content.replaceChildren();if(!row)return;const a=adLink('',buy(country,row.d[1]),'highlight-poster');const pic=image(row);pic.alt=row.n;const body=tag('div',undefined,'highlight-body');body.append(tag('strong',row.n),tag('span',row.c+' · '+dateLabel(row.d[0])),tag('span',t[14],'highlight-buy'));a.append(pic,body);content.append(a);pos.textContent=(idx+1)+' / '+events.length;}
 function move(n){if(!events.length)return;idx=(idx+n+events.length)%events.length;render();}
 const stop=()=>{if(timer){clearInterval(timer);timer=null}};const begin=()=>{if(events.length>1&&!timer)timer=setInterval(()=>move(1),6500)};
 left.onclick=()=>move(-1);right.onclick=()=>move(1);box.addEventListener('focusin',stop);box.addEventListener('focusout',()=>{if(active&&visible&&!box.contains(document.activeElement))begin()});controls.append(left,pos,right);box.append(title,content,controls,all);root.append(box);controllers.push({start:begin,stop});render();}
 const toggle=highlights.querySelector('[data-highlight-pause]');toggle.onclick=()=>{active=!active;toggle.textContent=t[active?25:26];toggle.setAttribute('aria-pressed',String(!active));active?start():halt();};toggle.textContent=t[active?25:26];
 const observer='IntersectionObserver'in window?new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;visible?start():halt()}):null;if(observer)observer.observe(highlights);else visible=true;
 reduced.addEventListener('change',()=>{if(reduced.matches){active=false;toggle.textContent=t[26];halt();}});document.addEventListener('visibilitychange',()=>{if(document.hidden)halt();else start()});
 fetch(dataPath+'highlights.json',{credentials:'omit',cache:'no-cache'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{for(const c of ['fr','es'])panel(c,(data.countries[c]||[]).filter(v=>v.d&&v.d[0]>=today()).slice(0,15));start()}).catch(()=>{highlights.querySelector('[data-highlight-grid]').textContent=t[32]});
 new MutationObserver(()=>{for(const box of root.querySelectorAll('[data-country]')){const c=box.dataset.country;box.querySelector('h3').textContent=c==='fr'?t[1]:t[2];box.querySelector('.highlight-all').href=agendaHref(c);box.querySelector('.highlight-all').textContent=t[27];}toggle.textContent=t[active?25:26]}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
})();
