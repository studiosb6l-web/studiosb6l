(async()=>{'use strict';
if(document.getElementById('b6l-opportunity-alerts'))return;
const flagRegions=new Set('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' '));
function countryLabel(row){const name=typeof row?.country==='string'?row.country.trim():'';const code=String(row?.countryCode||name).trim().toUpperCase();return flagRegions.has(code)?String.fromCodePoint(...[...code].map(c=>127397+c.charCodeAt(0)))+' '+name:name;}
const words={pt:['Oportunidade profissional','Pausar alertas','Retomar alertas','Regista-te e escolhe o teu plano','Escolhe um plano para receber oportunidades e novidades conforme as condições do plano.','Ver planos','Fonte verificada','Local não indicado'],en:['Professional opportunity','Pause alerts','Resume alerts','Register and choose your plan','Choose a plan to receive opportunities and updates under its delivery conditions.','View plans','Verified source','Location not stated'],es:['Oportunidad profesional','Pausar alertas','Reanudar alertas','Regístrate y elige tu plan','Elige un plan para recibir oportunidades y novedades según sus condiciones.','Ver planes','Fuente verificada','Ubicación no indicada'],fr:["Opportunité professionnelle", "Suspendre les alertes", "Reprendre les alertes", "Inscrivez-vous et choisissez une offre", "Choisissez une offre pour recevoir des opportunités et des nouveautés selon ses conditions.", "Voir les offres", "Source vérifiée", "Lieu non indiqué"],de:["Berufliches Angebot", "Meldungen pausieren", "Meldungen fortsetzen", "Registrieren und Tarif wählen", "Wählen Sie einen Tarif, um Angebote und Neuigkeiten zu den geltenden Bedingungen zu erhalten.", "Tarife ansehen", "Geprüfte Quelle", "Ort nicht angegeben"],ja:["仕事・募集情報", "通知を一時停止", "通知を再開", "登録してプランを選ぶ", "プランの条件に従い、募集情報や新着情報を受け取れます。", "プランを見る", "確認済みの情報源", "場所の記載なし"],zh:["职业机会", "暂停提醒", "恢复提醒", "注册并选择方案", "选择方案，按相应条款接收机会与最新消息。", "查看方案", "经核实的来源", "未注明地点"],ar:["فرصة مهنية", "إيقاف التنبيهات مؤقتاً", "استئناف التنبيهات", "سجّل واختر خطتك", "اختر خطة لتلقي الفرص والمستجدات وفقاً لشروطها.", "عرض الخطط", "مصدر موثّق", "الموقع غير مذكور"],ru:["Профессиональная возможность", "Приостановить уведомления", "Возобновить уведомления", "Зарегистрируйтесь и выберите тариф", "Выберите тариф, чтобы получать предложения и новости на его условиях.", "Посмотреть тарифы", "Проверенный источник", "Место не указано"],uk:["Професійна можливість", "Призупинити сповіщення", "Відновити сповіщення", "Зареєструйтеся й оберіть тариф", "Оберіть тариф, щоб отримувати пропозиції та новини на його умовах.", "Переглянути тарифи", "Перевірене джерело", "Місце не вказано"]};
const language=()=>{const l=(document.documentElement.lang||'en').split('-')[0];return Object.hasOwn(words,l)?l:'en';},t=()=>words[language()];
const mount=document.getElementById('b6l-opportunity-inline');
const mobile=mount?window.matchMedia('(max-width:760px)'):null;
const reduceMotion=mount?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
// The site may present a 1440px layout viewport on a narrow phone.
const compactTouch=()=>window.matchMedia('(pointer:coarse)').matches &&
 Math.min(window.screen.width,window.screen.height)<=600;
const cardLimit=()=>mount&&(mobile.matches||compactTouch())?1:3;
let entries=[],paused=false,languageShown=language(),timer,refreshVersion=0;
const choirSymbol='';
const shown=new Set(),countryTurns=new Map();let turn=0;
const countryKey=row=>String(row.countryCode||row.country).trim().toUpperCase();
const panel=document.createElement('aside');panel.id='b6l-opportunity-alerts';panel.setAttribute('aria-label',t()[0]);
const style=document.createElement('style');style.textContent='#b6l-opportunity-alerts{position:fixed;right:max(12px,env(safe-area-inset-right));bottom:166px;width:min(320px,calc(100vw - 24px));max-height:calc(100dvh - 196px);overflow:auto;z-index:900;display:grid;gap:8px;pointer-events:none;font:14px/1.4 system-ui;color:#fff}#b6l-opportunity-alerts button,#b6l-opportunity-alerts article{pointer-events:auto;background:#102239;color:#fff;border:1px solid #d5b477;border-radius:10px;padding:12px}#b6l-opportunity-alerts button{justify-self:end;cursor:pointer}#b6l-opportunity-alerts strong{display:block;color:#f1d398;font-size:16px;margin:4px 0}#b6l-opportunity-alerts p{margin:5px 0}#b6l-opportunity-alerts a{color:#f1d398;display:inline-block;margin:4px 12px 0 0;text-decoration:underline}#b6l-opportunity-alerts small{font-size:12px}#b6l-opportunity-alerts [hidden]{display:none!important}@media(max-width:600px){#b6l-opportunity-alerts{bottom:max(196px,calc(env(safe-area-inset-bottom) + 186px));width:min(218px,calc(100vw - 32px));max-height:min(48dvh,calc(100dvh - 256px));font-size:11px}#b6l-opportunity-alerts article{padding:7px 9px}#b6l-opportunity-alerts article p{margin:2px 0}#b6l-opportunity-alerts article small{font-size:10px}#b6l-opportunity-alerts article a{margin:2px 6px 0 0}#b6l-opportunity-alerts strong{font-size:14px}}@keyframes b6l-alert-in{from{opacity:0;transform:translateX(12px)}to{opacity:1;transform:translateX(0)}}#b6l-opportunity-alerts article{animation:b6l-alert-in .25s ease-out}#b6l-opportunity-alerts article.leaving{opacity:0;transform:translateX(12px);transition:opacity .25s,transform .25s}@media(prefers-reduced-motion:reduce){#b6l-opportunity-alerts article{animation:none!important;transition:none!important}}body:has(#b6l-more-tools[open]) #b6l-opportunity-alerts{display:none!important}';style.textContent+='#b6l-opportunity-alerts .choir-feature{order:-2;background:#162942;border:1px solid #d5b477;border-radius:10px;padding:8px 12px;font-weight:800;pointer-events:auto;margin:0;display:flex;align-items:center;gap:8px}#b6l-opportunity-alerts .choir-guide{width:clamp(72px,36%,124px);height:auto;aspect-ratio:1;flex:none;display:block;border-radius:6px;pointer-events:none}#b6l-opportunity-alerts .curated-location{font-weight:850;font-size:1.15em;color:#f1d398}#b6l-opportunity-alerts .curated-deadline{font-weight:750}#b6l-opportunity-alerts .curated-urgent{color:#ffd9d9}';document.head.append(style);
const pause=document.createElement('button');pause.type='button';pause.textContent=t()[1];const stack=document.createElement('div');stack.style.cssText='display:grid;gap:8px';panel.append(pause,stack);
const featured=document.createElement('a');featured.className='choir-feature';featured.hidden=true;panel.append(featured);
const featureText=mount?document.createElement('span'):featured;
if(mount){
 const guide=document.createElement('video');guide.className='choir-guide';
 guide.poster='/assets/atlantis-choir-guide.webp';guide.preload='none';
 guide.muted=true;guide.defaultMuted=true;guide.playsInline=true;
 guide.setAttribute('aria-hidden','true');guide.setAttribute('disablepictureinpicture','');
 featured.append(guide,featureText);
 if(typeof IntersectionObserver==='function'){
  const observer=new IntersectionObserver(([entry])=>{
   if(!entry.isIntersecting||reduceMotion.matches||guide.ended){guide.pause();return;}
   if(!guide.getAttribute('src'))guide.src='/assets/atlantis-choir-guide.mp4';
   guide.play().catch(()=>{});
  },{threshold:.55});
  observer.observe(featured);
 }
 reduceMotion.addEventListener('change',()=>{if(reduceMotion.matches)guide.pause()});
}
const labels={pt:['Coro em destaque','Ver anúncio'],en:['Featured choir opening','View notice'],es:['Coro destacado','Ver anuncio'],fr:["Annonce de chœur à la une", "Voir l’annonce"],de:["Aktuelles Chorangebot", "Anzeige ansehen"],ja:["注目の合唱団募集", "募集を見る"],zh:["精选合唱团招募", "查看公告"],ar:["فرصة مختارة للانضمام إلى جوقة", "عرض الإعلان"],ru:["Избранное объявление о наборе в хор", "Смотреть объявление"],uk:["Обране оголошення про набір до хору", "Переглянути оголошення"]};
const cataloguePath=lang=>lang==='pt'?'/oportunidades/musica/pt/':'/oportunidades/musica/';
function updateFeatured(){
 const choirs=entries.filter(row=>row.curated===true&&row.choir===true&&valid(row)).sort((a,b)=>Date.parse(a.expiresAt)-Date.parse(b.expiresAt));
 const top=choirs[0];
 featured.hidden=paused||!top;
 if(!top)return;
 featured.href=top.detailPath||cataloguePath(language())+'#voice';
 featureText.textContent=[choirSymbol,labels[language()][0],'·',top.location].filter(Boolean).join(' ');
}
async function loadCurated(lang){
 try{
  const path=cataloguePath(lang);
  const response=await fetch(path,{credentials:'omit',cache:'no-cache',signal:AbortSignal.timeout(10000)});
  if(!response.ok)return [];
  const doc=new DOMParser().parseFromString(await response.text(),'text/html');
  const rows=[];
  for(const section of doc.querySelectorAll('main section[id]')){
   if(!/^[a-z]{2,8}$/.test(section.id))continue;
   for(const [index,card] of [...section.querySelectorAll('article[data-expires]')].entries()){
    const title=card.querySelector('.job-title')?.textContent?.trim().slice(0,200);
    const location=card.querySelector('.location')?.textContent?.trim().slice(0,130);
    const detailHref=card.querySelector('[data-opportunity-detail]')?.getAttribute('href');
    const detailPath=/^\/oportunidades\/ofertas\/[a-z0-9-]+\/$/.test(detailHref??'')?detailHref:'';
    if(!title||!location)continue;
    const mark=Array.from(location).slice(0,2).map(c=>c.codePointAt(0));
    const countryCode=mark.length===2&&mark.every(cp=>cp>=127462&&cp<=127487)?String.fromCharCode(...mark.map(cp=>cp-127397)):'';
    const expiresAt=card.dataset.expires;
    const deadline=Number(card.dataset.deadline);
    const date=card.querySelector('.deadline strong')?.textContent?.trim().slice(0,100)||'';
    if(!Number.isFinite(Date.parse(expiresAt))||Date.parse(expiresAt)<=Date.now())continue;
    rows.push({id:'curated-'+section.id+'-'+index,title,location,country:countryCode||'Worldwide',countryCode,
     expiresAt,deadline,date,detailPath,source:'STUDIOSB6L',verified:true,curated:true,section:section.id,
     choir:section.id==='voice'&&/\b(?:choir|chorus|coro)\b/i.test(title)});
   }
  }
  return rows.slice(0,120);
 }catch{return [];}
}
function valid(r){return r?.verified===true&&typeof r.id==='string'&&r.id.trim()&&typeof r.title==='string'&&r.title.trim()&&typeof r.source==='string'&&r.source.trim()&&typeof r.country==='string'&&Date.parse(r.expiresAt)>Date.now();}
async function load(path){try{const r=await fetch(path,{credentials:'omit',cache:'no-cache',signal:AbortSignal.timeout(10000)});return r.ok?await r.json():null}catch{return null}}
async function refresh(){const version=++refreshVersion;const [feed,market,direct,curated]=await Promise.all([load('/data/music-opportunities.json'),load('/assets/approved-marketplace.json'),load('https://studiosb6l-artists-api.studiosb6l.workers.dev/api/profiles/requests/public'),loadCurated(language())]);if(version!==refreshVersion)return;const seen=new Set();entries=[...curated,...(direct?.success===true&&Array.isArray(direct.items)?direct.items:[]),...(feed?.enabled===true&&Array.isArray(feed.items)?feed.items:[]),...(Array.isArray(market?.opportunities)?market.opportunities.filter(r=>r.approved===true):[])].filter(r=>valid(r)&&!seen.has(r.id)&&seen.add(r.id)).slice(0,180);updateFeatured();for(const id of shown)if(!entries.some(r=>r.id===id))shown.delete(id);for(const country of countryTurns.keys())if(!entries.some(r=>countryKey(r)===country))countryTurns.delete(country);for(const node of [...stack.children])if(!entries.some(r=>r.id===node.dataset.id))node.remove();panel.hidden=!entries.length;if(mount)mount.hidden=!entries.length;if(entries.length&&!panel.isConnected)(mount||document.body).append(panel);}
function next(){for(const node of [...stack.children])if(Number(node.dataset.expires)<=Date.now())node.remove();if(paused||document.hidden)return;entries=entries.filter(valid);updateFeatured();panel.hidden=!entries.length;if(!entries.length)return;// Complete the unseen cycle before repeating any opportunity. Prefer the country
// waiting longest, while never duplicating a card that is still visible.
const visible=new Set([...stack.children].map(c=>c.dataset.id));
if(entries.every(r=>shown.has(r.id)))shown.clear();
const candidates=entries.filter(r=>!shown.has(r.id)&&!visible.has(r.id));
let row;for(const candidate of candidates)if(!row||(countryTurns.get(countryKey(candidate))||0)<(countryTurns.get(countryKey(row))||0))row=candidate;
if(!row)return;
shown.add(row.id);countryTurns.set(countryKey(row),++turn);
const summary=row.curated?row.title:(globalThis.b6lOpportunityTitle?.(row,language())??row.title);const translated=summary!==row.title;const card=document.createElement('article');card.dataset.id=row.id;card.dataset.expires=String(Date.parse(row.expiresAt));const label=document.createElement('small');label.textContent=t()[0];const title=document.createElement('strong');title.textContent=String(translated?summary:(row.role||row.title)).slice(0,180);const offer=document.createElement('p');offer.textContent=!translated&&row.role&&row.title!==row.role?row.title.slice(0,200):'';offer.hidden=!offer.textContent;const place=document.createElement('p');place.textContent=row.location||[row.city,countryLabel(row)].filter(v=>typeof v==='string'&&v.trim()).join(' · ')||t()[7];if(row.curated)place.className='curated-location';const source=document.createElement('small');source.textContent=row.curated?({pt:'Seleção STUDIOSB6L',en:'Selected by STUDIOSB6L',es:'Selección STUDIOSB6L',fr:"Sélection STUDIOSB6L",de:"Auswahl von STUDIOSB6L",ja:"STUDIOSB6Lの選定",zh:"STUDIOSB6L 精选",ar:"اختيار STUDIOSB6L",ru:"Выбор STUDIOSB6L",uk:"Вибір STUDIOSB6L"})[language()]:t()[6]+': '+row.source.slice(0,100);const join=document.createElement('a');join.href='/conta/?plan=PRO&period=monthly&lang='+language()+'#registration-panel';join.textContent=({pt:'Para mais informações sobre este anúncio, subscreva o plano PRO.',en:'For more information about this listing, subscribe to PRO.',es:'Para más información sobre este anuncio, suscríbete al plan PRO.',fr:"Pour en savoir plus sur cette annonce, abonnez-vous à l’offre PRO.",de:"Für weitere Informationen zu diesem Angebot abonnieren Sie den PRO-Tarif.",ja:"この募集の詳細を見るにはPROプランに登録してください。",zh:"订阅 PRO 方案以查看此信息的详情。",ar:"اشترك في خطة PRO لمعرفة المزيد عن هذا الإعلان.",ru:"Чтобы узнать подробности об этом объявлении, подключите тариф PRO.",uk:"Щоб дізнатися більше про це оголошення, оформте підписку PRO."})[language()];if(row.curated){join.href=row.detailPath||cataloguePath(language())+'#'+row.section;join.textContent=labels[language()][1];card.append(label,place,title,offer);if(row.date){const date=document.createElement('p');date.textContent=row.date;date.className='curated-deadline';card.append(date);}const now=Date.now();const upcoming=entries.filter(item=>item.curated&&item.deadline>now&&item.deadline-now<15*86400000).sort((a,b)=>a.deadline-b.deadline).slice(0,3);if(upcoming.some(item=>item.id===row.id)){const badge=document.createElement('strong');badge.textContent=({en:"URGENT",pt:"URGENTE",es:"URGENTE",fr:"URGENT",de:"DRINGEND",ja:"急募",zh:"紧急",ar:"عاجل",ru:"СРОЧНО",uk:"ТЕРМІНОВО"})[language()];badge.className='curated-urgent';card.append(badge);}}else card.append(label,title,offer,place);if(row.paymentType==='unpaid'){const pay=document.createElement('p');pay.textContent=({pt:'Colaboração gratuita',es:'Colaboración gratuita',en:'Unpaid collaboration',fr:"Collaboration non rémunérée",de:"Unbezahlte Zusammenarbeit",ja:"無報酬の協力",zh:"无偿合作",ar:"تعاون غير مدفوع",ru:"Неоплачиваемое сотрудничество",uk:"Неоплачувана співпраця"})[language()];card.append(pay);}card.append(source,join);if(mount&&stack.children.length>=cardLimit())stack.firstElementChild?.remove();if(stack.children.length<cardLimit())stack.append(card);}
pause.addEventListener('click',()=>{paused=!paused;stack.hidden=paused;pause.textContent=t()[paused?2:1];updateFeatured();panel.hidden=false;if(!paused)schedule(1000);});
function schedule(ms){clearTimeout(timer);timer=setTimeout(tick,ms)}
function tick(){
 if(paused||document.hidden||document.getElementById('b6l-more-tools')?.open){schedule(3000);return;}
 if(!mount){
  if(stack.children.length>=Math.min(3,entries.length)&&stack.children.length){
   const oldest=stack.firstElementChild;oldest.classList.add('leaving');
   setTimeout(()=>{oldest.remove();schedule(1000+Math.floor(Math.random()*2001));},250);
   return;
  }
  next();schedule(3000);return;
 }
 // A tap can leave :hover (and button focus) stuck on a touchscreen.
 const mouseHover=window.matchMedia('(hover:hover) and (pointer:fine)').matches&&panel.matches(':hover');
 if(stack.contains(document.activeElement)||mouseHover){schedule(2000);return;}
 if(reduceMotion.matches&&stack.children.length){schedule(8000);return;}
 if(mount&&stack.children.length){
  const box=panel.getBoundingClientRect();
  if(box.bottom<=0||box.top>=window.innerHeight){schedule(3000);return;}
 }
 next();schedule(8500);
}
mobile?.addEventListener('change',()=>{while(stack.children.length>cardLimit())stack.firstElementChild?.remove();});
await refresh();schedule(1000);setInterval(()=>{if(!document.hidden)refresh();},300000);
new MutationObserver(()=>{const current=language();if(current===languageShown)return;languageShown=current;pause.textContent=t()[paused?2:1];panel.setAttribute('aria-label',t()[0]);stack.replaceChildren();shown.clear();countryTurns.clear();void refresh();schedule(1000);}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();

