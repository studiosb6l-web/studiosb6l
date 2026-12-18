/* Presentation only: one anonymous aggregate read, never a page-open writer. */
import { SITE_VISIT_REFERENCE, SITE_VISIT_SNAPSHOT, parseSiteVisitSnapshot } from './site-visit-snapshot.mjs';
export const PAGE_OPEN_DISPLAY_BASE = SITE_VISIT_REFERENCE;
export const PAGE_OPEN_PATH = SITE_VISIT_SNAPSHOT;

const words = {
  pt:['Páginas + base','Valor de base','Contagem indisponível','Aberturas medidas com consentimento nas páginas abrangidas, de {start} a {end}: {views}. Base editorial: {base}. Total apresentado: {total}.'],
  en:['Page views + base','Base reference','Counting unavailable','Consented views on measured pages from {start} to {end}: {views}. Editorial base: {base}. Display total: {total}.'],
  es:['Páginas + base','Valor de base','Recuento no disponible','Vistas con consentimiento en páginas medidas del {start} al {end}: {views}. Base editorial: {base}. Total mostrado: {total}.'],
  fr:['Pages vues + base','Valeur de base','Comptage indisponible','Vues avec consentement sur les pages mesurées du {start} au {end} : {views}. Base éditoriale : {base}. Total affiché : {total}.'],
  de:['Aufrufe + Basis','Ausgangswert','Zählung nicht verfügbar','Seitenaufrufe mit Einwilligung auf erfassten Seiten vom {start} bis zum {end}: {views}. Redaktioneller Basiswert: {base}. Angezeigte Summe: {total}.'],
  ja:['閲覧数＋基準値','基準値','計測データを取得できません','{start}から{end}までの計測対象ページの同意済み閲覧数：{views}。表示用の基準値：{base}。表示合計：{total}。'],
  zh:['浏览量＋基数','参考基数','计数暂不可用','从 {start} 到 {end}的已同意计量页面浏览量：{views}。显示参考基数：{base}。显示总数：{total}。'],
  ar:['المشاهدات + الأساس','القيمة المرجعية','العدّ غير متاح','المشاهدات المقاسة بموافقة المستخدم من {start} إلى {end}: {views}. القيمة المرجعية للعرض: {base}. الإجمالي المعروض: {total}.'],
  ru:['Просмотры + база','Базовое число','Подсчёт недоступен','Просмотры с согласия на измеряемых страницах с {start} по {end}: {views}. Редакционная база: {base}. Итог на экране: {total}.'],
  uk:['Перегляди + база','Базове число','Підрахунок недоступний','Виміряні перегляди за згодою користувачів з {start} до {end}: {views}. Редакційна база: {base}. Показана сума: {total}.'],
};

export function parsePageOpenTotal(payload, now) {
  const snapshot = parseSiteVisitSnapshot(payload, now);
  return snapshot ? {schema:1,...snapshot} : null;
}

export async function readPageOpenTotal(configuration, origin, fetcher=globalThis.fetch) {
  // Empty by default. Add this exact site-origin path after the aggregate is deployed and verified.
  if (configuration !== PAGE_OPEN_PATH || typeof fetcher !== 'function') return null;
  try {
    const response = await fetcher(new URL(PAGE_OPEN_PATH,origin).href,{
      method:'GET',mode:'same-origin',credentials:'omit',referrerPolicy:'no-referrer',
      redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000),
    });
    if (!response.ok || !/^application\/json(?:\s*;|\s*$)/i.test(response.headers.get('Content-Type')||'')) return null;
    return parsePageOpenTotal(await response.json());
  } catch { return null; }
}

export function describePageOpenTotal(locale, aggregate) {
  const key = String(locale).toLowerCase().split(/[-_]/)[0];
  const [liveLabel, baseLabel, inactiveDetail, detail] = Object.hasOwn(words,key) ? words[key] : words.en;
  let format, date;
  try { format=new Intl.NumberFormat(locale); date=new Intl.DateTimeFormat(locale,{dateStyle:'short',timeZone:'UTC'}); }
  catch { format=new Intl.NumberFormat('en'); date=new Intl.DateTimeFormat('en',{dateStyle:'short',timeZone:'UTC'}); }
  const checked=parsePageOpenTotal(aggregate);
  const base=format.format(PAGE_OPEN_DISPLAY_BASE);
  if (!checked) return {state:'inactive',label:baseLabel,value:base,detail:baseLabel+' · '+base+' · '+inactiveDetail};
  const value=format.format(PAGE_OPEN_DISPLAY_BASE+checked.pageViews);
  const formatDate=day=>date.format(new Date(day+'T00:00:00Z'));
  const values={start:formatDate(checked.activationDate),end:formatDate(checked.throughDate),views:format.format(checked.pageViews),base,total:value};
  return {state:'active',label:liveLabel,value,detail:detail.replace(/\{(start|end|views|base|total)\}/g,(_,name)=>values[name])};
}

export function publicCounterPosition(rect, view, chatOpen, obstructed=()=>false) {
  if(!rect||chatOpen||!rect.height)return null;
  const scale=view.scale||1,left=rect.left,top=rect.bottom+5/scale,width=94/scale,height=36/scale;
  if(left<view.left||left+width>view.left+view.width-8/scale||
    top+height>view.top+view.height-12/scale||obstructed(left,top,width,height))return null;
  return {left,top,scale:1/scale};
}

if (typeof document!=='undefined') {
  const counter=document.getElementById('b6l-public-count-display');
  if (counter) {
    let queued=false, robot=null, aggregate=null;
    const vv=window.visualViewport;
    const interactive='a[href],button,input,select,textarea,summary,iframe,video,[role="button"],[role="dialog"],[contenteditable]';
    const obstructed=(left,top,width,height)=>[.12,.5,.88].some(y=>[.12,.5,.88].some(x=>
      document.elementsFromPoint(left+width*x,top+height*y).some(node=>!counter.contains(node)&&node.closest(interactive))));
    function paint() {
      queued=false;
      counter.hidden=true;
      const node=document.querySelector('.b6l-support-floater');
      if (node!==robot) {
        robotWatch.disconnect();
        robot=node;
        if(robot)robotWatch.observe(robot,{attributes:true,attributeFilter:['style','hidden','aria-expanded']});
      }
      if (!robot||robot.hidden) return;
      const view={left:vv?.offsetLeft||0,top:vv?.offsetTop||0,width:vv?.width||innerWidth,height:vv?.height||innerHeight,scale:vv?.scale||1};
      const position=publicCounterPosition(robot.getBoundingClientRect(),view,robot.getAttribute('aria-expanded')==='true',obstructed);
      if (!position) return;
      const text=describePageOpenTotal(document.documentElement.lang||'en',aggregate);
      counter.dataset.countState=text.state;
      counter.title=text.detail;
      const label=counter.querySelector('.b6l-count-detail');
      if(label.textContent!==text.label) label.textContent=text.label;
      const output=counter.querySelector('output');
      if(output.textContent!==text.value) output.textContent=text.value;
      if(output.getAttribute('aria-label')!==text.detail) output.setAttribute('aria-label',text.detail);
      counter.style.left=position.left+'px';
      counter.style.top=position.top+'px';
      counter.style.setProperty('--b6l-dock-scale',String(position.scale));
      counter.hidden=false;
    }
    const queue=()=>{if(!queued){queued=true;requestAnimationFrame(paint);}};
    const robotWatch=new MutationObserver(queue);
    new MutationObserver(queue).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    for(const target of [window,vv])if(target)for(const event of ['scroll','resize','pageshow'])target.addEventListener(event,queue,{passive:true});
    queue();
    void readPageOpenTotal(counter.dataset.pageViewEndpoint,location.origin).then(result=>{aggregate=result;queue();});
  }
}
