(async()=>{'use strict';
if(document.getElementById('b6l-opportunity-alerts'))return;
const flagRegions=new Set('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' '));
function countryLabel(row){const name=typeof row?.country==='string'?row.country.trim():'';const code=String(row?.countryCode||name).trim().toUpperCase();return flagRegions.has(code)?String.fromCodePoint(...[...code].map(c=>127397+c.charCodeAt(0)))+' '+name:name;}
const words={pt:['Oportunidade profissional','Pausar alertas','Retomar alertas','Regista-te e escolhe o teu plano','Escolhe um plano para receber oportunidades e novidades conforme as condições do plano.','Ver planos','Fonte verificada','Local não indicado'],en:['Professional opportunity','Pause alerts','Resume alerts','Register and choose your plan','Choose a plan to receive opportunities and updates under its delivery conditions.','View plans','Verified source','Location not stated'],es:['Oportunidad profesional','Pausar alertas','Reanudar alertas','Regístrate y elige tu plan','Elige un plan para recibir oportunidades y novedades según sus condiciones.','Ver planes','Fuente verificada','Ubicación no indicada']};
const language=()=>{const l=(document.documentElement.lang||'en').split('-')[0];return Object.hasOwn(words,l)?l:'en';},t=()=>words[language()];
const mount=document.getElementById('b6l-opportunity-inline');
const mobile=mount?window.matchMedia('(max-width:760px)'):null;
const reduceMotion=mount?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
const cardLimit=()=>mount&&mobile.matches?1:3;
let entries=[],paused=false,languageShown=language(),timer;
const shown=new Set(),countryTurns=new Map();let turn=0;
const countryKey=row=>String(row.countryCode||row.country).trim().toUpperCase();
const panel=document.createElement('aside');panel.id='b6l-opportunity-alerts';panel.setAttribute('aria-label',t()[0]);
const style=document.createElement('style');style.textContent='#b6l-opportunity-alerts{position:fixed;right:max(12px,env(safe-area-inset-right));bottom:166px;width:min(320px,calc(100vw - 24px));max-height:calc(100dvh - 196px);overflow:auto;z-index:900;display:grid;gap:8px;pointer-events:none;font:14px/1.4 system-ui;color:#fff}#b6l-opportunity-alerts button,#b6l-opportunity-alerts article{pointer-events:auto;background:#102239;color:#fff;border:1px solid #d5b477;border-radius:10px;padding:12px}#b6l-opportunity-alerts button{justify-self:end;cursor:pointer}#b6l-opportunity-alerts strong{display:block;color:#f1d398;font-size:16px;margin:4px 0}#b6l-opportunity-alerts p{margin:5px 0}#b6l-opportunity-alerts a{color:#f1d398;display:inline-block;margin:4px 12px 0 0;text-decoration:underline}#b6l-opportunity-alerts small{font-size:12px}#b6l-opportunity-alerts [hidden]{display:none!important}@media(max-width:600px){#b6l-opportunity-alerts{bottom:max(196px,calc(env(safe-area-inset-bottom) + 186px));width:min(218px,calc(100vw - 32px));max-height:min(48dvh,calc(100dvh - 256px));font-size:11px}#b6l-opportunity-alerts article{padding:7px 9px}#b6l-opportunity-alerts article p{margin:2px 0}#b6l-opportunity-alerts article small{font-size:10px}#b6l-opportunity-alerts article a{margin:2px 6px 0 0}#b6l-opportunity-alerts strong{font-size:14px}}@keyframes b6l-alert-in{from{opacity:0;transform:translateX(12px)}to{opacity:1;transform:translateX(0)}}#b6l-opportunity-alerts article{animation:b6l-alert-in .25s ease-out}#b6l-opportunity-alerts article.leaving{opacity:0;transform:translateX(12px);transition:opacity .25s,transform .25s}@media(prefers-reduced-motion:reduce){#b6l-opportunity-alerts article{animation:none!important;transition:none!important}}body:has(#b6l-more-tools[open]) #b6l-opportunity-alerts{display:none!important}';document.head.append(style);
const pause=document.createElement('button');pause.type='button';pause.textContent=t()[1];const stack=document.createElement('div');stack.style.cssText='display:grid;gap:8px';panel.append(pause,stack);
function valid(r){return r?.verified===true&&typeof r.id==='string'&&r.id.trim()&&typeof r.title==='string'&&r.title.trim()&&typeof r.source==='string'&&r.source.trim()&&typeof r.country==='string'&&Date.parse(r.expiresAt)>Date.now();}
async function load(path){try{const r=await fetch(path,{credentials:'omit',cache:'no-cache',signal:AbortSignal.timeout(10000)});return r.ok?await r.json():null}catch{return null}}
async function refresh(){const [feed,market,direct]=await Promise.all([load('/data/music-opportunities.json'),load('/assets/approved-marketplace.json'),load('https://studiosb6l-artists-api.studiosb6l.workers.dev/api/profiles/requests/public')]);const seen=new Set();entries=[...(direct?.success===true&&Array.isArray(direct.items)?direct.items:[]),...(feed?.enabled===true&&Array.isArray(feed.items)?feed.items:[]),...(Array.isArray(market?.opportunities)?market.opportunities.filter(r=>r.approved===true):[])].filter(r=>valid(r)&&!seen.has(r.id)&&seen.add(r.id)).slice(0,100);for(const id of shown)if(!entries.some(r=>r.id===id))shown.delete(id);for(const country of countryTurns.keys())if(!entries.some(r=>countryKey(r)===country))countryTurns.delete(country);for(const node of [...stack.children])if(!entries.some(r=>r.id===node.dataset.id))node.remove();panel.hidden=!entries.length;if(mount)mount.hidden=!entries.length;if(entries.length&&!panel.isConnected)(mount||document.body).append(panel);}
function next(){for(const node of [...stack.children])if(Number(node.dataset.expires)<=Date.now())node.remove();if(paused||document.hidden)return;entries=entries.filter(valid);panel.hidden=!entries.length;if(!entries.length)return;// Complete the unseen cycle before repeating any opportunity. Prefer the country
// waiting longest, while never duplicating a card that is still visible.
const visible=new Set([...stack.children].map(c=>c.dataset.id));
if(entries.every(r=>shown.has(r.id)))shown.clear();
const candidates=entries.filter(r=>!shown.has(r.id)&&!visible.has(r.id));
let row;for(const candidate of candidates)if(!row||(countryTurns.get(countryKey(candidate))||0)<(countryTurns.get(countryKey(row))||0))row=candidate;
if(!row)return;
shown.add(row.id);countryTurns.set(countryKey(row),++turn);
const card=document.createElement('article');card.dataset.id=row.id;card.dataset.expires=String(Date.parse(row.expiresAt));const label=document.createElement('small');label.textContent=t()[0];const title=document.createElement('strong');title.textContent=String(row.role||row.title).slice(0,180);const offer=document.createElement('p');offer.textContent=row.role&&row.title!==row.role?row.title.slice(0,200):'';offer.hidden=!offer.textContent;const place=document.createElement('p');place.textContent=[row.city,countryLabel(row)].filter(v=>typeof v==='string'&&v.trim()).join(' · ')||t()[7];const source=document.createElement('small');source.textContent=t()[6]+': '+row.source.slice(0,100);const pitch=document.createElement('p');pitch.textContent=t()[4];const join=document.createElement('a');join.href='/conta/?tipo=visitor&lang='+language()+'#registration-panel';join.textContent=t()[3];const plans=document.createElement('a');plans.href='/#b6l-membership-preview';plans.textContent=t()[5];card.append(label,title,offer,place);if(row.paymentType==='unpaid'){const pay=document.createElement('p');pay.textContent=({pt:'Colaboração gratuita',es:'Colaboración gratuita',en:'Unpaid collaboration'})[language()];card.append(pay);}card.append(source,pitch);if(/^(direct:|official-)/.test(row.id)){const detail=document.createElement('a');detail.href='/oportunidades/ver/?id='+encodeURIComponent(row.id);detail.textContent=({pt:'Ver oportunidade',es:'Ver oportunidad',en:'View opportunity'})[language()];card.append(detail);}card.append(join,plans);if(mount&&stack.children.length>=cardLimit())stack.firstElementChild?.remove();if(stack.children.length<cardLimit())stack.append(card);}
pause.addEventListener('click',()=>{paused=!paused;stack.hidden=paused;pause.textContent=t()[paused?2:1];panel.hidden=false;});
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
 if(panel.contains(document.activeElement)||panel.matches(':hover')){schedule(2000);return;}
 if(reduceMotion.matches&&stack.children.length){schedule(8000);return;}
 if(mount&&stack.children.length){
  const box=panel.getBoundingClientRect();
  if(box.bottom<=0||box.top>=window.innerHeight){schedule(3000);return;}
 }
 next();schedule(8500);
}
mobile?.addEventListener('change',()=>{while(stack.children.length>cardLimit())stack.firstElementChild?.remove();});
await refresh();schedule(1000);setInterval(()=>{if(!document.hidden)refresh();},300000);
new MutationObserver(()=>{const current=language();if(current===languageShown)return;languageShown=current;pause.textContent=t()[paused?2:1];panel.setAttribute('aria-label',t()[0]);stack.replaceChildren();schedule(1000);}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
