const words={
 pt:['Contador','Base + atividade: início e catálogo'],es:['Contador','Base + actividad: inicio y catálogo'],
 en:['Counter','Base + activity: home and catalogue'],fr:['Compteur','Base + activité : accueil et catalogue'],
 de:['Zähler','Basis + Aktivität: Start und Katalog'],ja:['カウンター','基準値＋ホーム・カタログの操作'],
 zh:['计数器','基数＋首页与目录活动'],ar:['العدّاد','الأساس + نشاط الرئيسية والفهرس'],
 ru:['Счётчик','База + действия: главная и каталог'],uk:['Лічильник','База + дії: головна й каталог']
};
export function publicCounterPosition(rect, view, chatOpen, obstructed=()=>false){
 if(!rect||chatOpen||!rect.height)return null;
 const scale=view.scale||1,left=rect.left,top=rect.bottom+5/scale,width=130/scale,height=64/scale;
 if(left<view.left||left+width>view.left+view.width-8/scale||
   top+height>view.top+view.height-12/scale||obstructed(left,top,width,height))return null;
 return {left,top,scale:1/scale};
}
export function localCounterWords(locale){return words[locale.split('-')[0]]||words.en;}

if(typeof document!=='undefined'){
 const counter=document.getElementById('b6l-public-count-display');
 if(counter){
  let total=null, queued=false, robot=null;
  const vv=window.visualViewport;
  const interactive='a[href],button,input,select,textarea,summary,iframe,video,[role="button"],[role="dialog"],[contenteditable]';
  const obstructed=(left,top,width,height)=>[.12,.5,.88].some(y=>[.12,.5,.88].some(x=>
    document.elementsFromPoint(left+width*x,top+height*y).some(node=>!counter.contains(node)&&node.closest(interactive))));
  function paint(){
   queued=false;
   counter.hidden=true;
   if(total===null)return;
   const node=document.querySelector('.b6l-support-floater');
   if(node!==robot){
    robotWatch.disconnect();
    robot=node;
    if(robot)robotWatch.observe(robot,{attributes:true,attributeFilter:['style','hidden','aria-expanded']});
   }
   if(!robot||robot.hidden)return;
   const view={left:vv?.offsetLeft||0,top:vv?.offsetTop||0,width:vv?.width||innerWidth,height:vv?.height||innerHeight,scale:vv?.scale||1};
   const position=publicCounterPosition(robot.getBoundingClientRect(),view,robot.getAttribute('aria-expanded')==='true',obstructed);
   if(!position)return;
   const locale=document.documentElement.lang||'en';
   const [label,detail]=localCounterWords(locale);
   counter.querySelector('.b6l-count-label').textContent=label;
   counter.querySelector('.b6l-count-detail').textContent=detail;
   const output=counter.querySelector('output');
   output.textContent=new Intl.NumberFormat(locale).format(total);
   output.setAttribute('aria-label',label+' · '+detail);
   counter.style.left=position.left+'px';
   counter.style.top=position.top+'px';
   counter.style.setProperty('--b6l-dock-scale',String(position.scale));
   counter.hidden=false;
  }
  const queue=()=>{if(!queued){queued=true;requestAnimationFrame(paint);}};
  const robotWatch=new MutationObserver(queue);
  new MutationObserver(queue).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  for(const target of [window,vv])if(target)for(const event of ['scroll','resize','pageshow'])target.addEventListener(event,queue,{passive:true});
  fetch('https://studiosb6l-artists-api.studiosb6l.workers.dev/api/site-action-total',
   {credentials:'omit',referrerPolicy:'no-referrer'}).then(response=>response.ok?response.json():null).then(data=>{
   if(Number.isSafeInteger(data?.total)&&data.total>=0){total=data.total;queue();}
  }).catch(()=>{});
 }
}
