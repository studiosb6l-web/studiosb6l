import {makeSupportRobot} from './support-robot.mjs';

// The home shortcut and the original conversation share the same position.
const host=document.getElementById('b6l-support-robot');
const words={
 pt:['Contador','Base + atividade: início e catálogo'],es:['Contador','Base + actividad: inicio y catálogo'],
 en:['Counter','Base + activity: home and catalogue'],fr:['Compteur','Base + activité : accueil et catalogue'],
 de:['Zähler','Basis + Aktivität: Start und Katalog'],ja:['カウンター','基準値＋ホーム・カタログの操作'],
 zh:['计数器','基数＋首页与目录活动'],ar:['العدّاد','الأساس + نشاط الرئيسية والفهرس'],
 ru:['Счётчик','База + действия: главная и каталог'],uk:['Лічильник','База + дії: головна й каталог']
};
if(host){
 const floater=document.createElement('button');
 floater.type='button';
 floater.className='b6l-support-floater';
 floater.hidden=true;
 floater.setAttribute('aria-controls','b6l-support-panel');
 floater.append(makeSupportRobot());
 document.body.append(floater);
 const counter=document.getElementById('b6l-public-count-display');
 let count=null, queued=0, wasOpen=false;
 const vv=window.visualViewport;
 const interactive='a[href],button,input,select,textarea,summary,iframe,video,[role="button"],[role="dialog"],[contenteditable]';
 const obstructed=(left,top,width,height=width)=>[.12,.5,.88].some(y=>[.12,.5,.88].some(x=>
   document.elementsFromPoint(left+width*x,top+height*y).some(node=>!floater.contains(node)&&!counter?.contains(node)&&!host.contains(node)&&node.closest(interactive))
 ));
 const hide=()=>{floater.hidden=true;if(counter)counter.hidden=true;host.classList.remove('b6l-support-anchored');};
 function refresh(){
  queued=0;
  const toggle=host.querySelector('.b6l-support-toggle');
  const dialog=document.querySelector('dialog[open], #b6l-door-intro[data-curtain]');
  if(!toggle||dialog){hide();return;}
  const open=toggle.getAttribute('aria-expanded')==='true';
  const scale=vv?.scale||1,h=vv?.height||innerHeight,w=vv?.width||innerWidth;
  const left=(vv?.offsetLeft||0)+10/scale, offset=vv?.offsetTop||0, s=64/scale;
  const labelWidth=130/scale,labelHeight=64/scale,gap=5/scale;
  const footprint=s;
  const lane=[.57,.43,.70,.31,.80,.20].map(f=>offset+h*f);
  const y=lane.find(top=>top+footprint<offset+h-12/scale&&!obstructed(left,top,s))
    ?? (open ? offset+Math.max(4/scale,(h-footprint)/2) : undefined);
  if(y===undefined){hide();return;}
  floater.setAttribute('aria-label',toggle.textContent.trim());
  floater.setAttribute('aria-expanded',String(open));
  floater.lang=host.lang;
  floater.style.left=left+'px';
  floater.style.top=y+'px';
  floater.style.setProperty('--b6l-dock-scale',String(1/scale));
  // Wide screens place the panel to the right; narrow screens place it
  // above the robot if there is more room there, otherwise just below.
  const right=w*scale>=540, above=y-offset>offset+h-(y+footprint);
  const room=right?h:(above?y-offset:offset+h-(y+footprint));
  const panelHeight=Math.max(94,Math.min(390,room*scale-22));
  const top=right?Math.min(y,offset+h-(panelHeight+14)/scale):
     above?y-(panelHeight+8)/scale:y+footprint+8/scale;
  host.style.setProperty('--b6l-anchor-left',(right?left+s+10/scale:left)+'px');
  host.style.setProperty('--b6l-anchor-top',Math.max(offset+6/scale,top)+'px');
  host.style.setProperty('--b6l-anchor-scale',String(1/scale));
  host.style.setProperty('--b6l-anchor-width',Math.max(180,Math.min(390,w*scale-(right?96:25)))+'px');
  host.style.setProperty('--b6l-anchor-height',panelHeight+'px');
  host.classList.toggle('b6l-support-anchored',open);
  toggle.tabIndex=open?-1:0;
  floater.hidden=false;
  if(counter)counter.hidden=true;
  if(count!==null&&!open&&y+s+gap+labelHeight<offset+h-12/scale&&
    left+labelWidth<(vv?.offsetLeft||0)+w-8/scale&&!obstructed(left,y+s+gap,labelWidth,labelHeight)){
   const code=document.documentElement.lang.split('-')[0];
   const [label,detail]=words[code]||words.en;
   counter.querySelector('.b6l-count-label').textContent=label;
   counter.querySelector('.b6l-count-detail').textContent=detail;
   const val=counter.querySelector('output'); val.textContent=new Intl.NumberFormat(code||'en').format(count);
   val.setAttribute('aria-label',label+' · '+detail);
   counter.style.left=left+'px';
   counter.style.top=y+s+gap+'px';
   counter.style.setProperty('--b6l-dock-scale',String(1/scale));
   counter.hidden=false;
  }
  if(wasOpen&&!open&&host.contains(document.activeElement))floater.focus({preventScroll:true});
  wasOpen=open;
 }
 const queue=()=>{if(!queued)queued=requestAnimationFrame(refresh);};
 for(const target of [window,vv]) if(target) for(const event of ['scroll','resize'])target.addEventListener(event,queue,{passive:true});
 addEventListener('pageshow',queue);
 document.addEventListener('toggle',queue,true);
 document.addEventListener('pointerup',queue,{passive:true});
 const mutation=new MutationObserver(queue);
 mutation.observe(host,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-expanded','lang']});
 mutation.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 const curtain=document.querySelector('#b6l-door-intro');
 if(curtain)mutation.observe(curtain,{attributes:true,attributeFilter:['data-curtain','hidden']});
 floater.addEventListener('click',()=>{
   // Set before opening so the shared chat never scrolls to the inline version.
   host.classList.add('b6l-support-anchored');
   host.querySelector('.b6l-support-toggle')?.click();
   queue();
 });
 if(counter){
  fetch('https://studiosb6l-artists-api.studiosb6l.workers.dev/api/site-action-total',
   {credentials:'omit',referrerPolicy:'no-referrer'}).then(response=>response.ok?response.json():null).then(data=>{
   if(!Number.isSafeInteger(data?.total)||data.total<0)return;
   count=data.total;
   queue();
  }).catch(()=>{});
 }
 queue();
}
