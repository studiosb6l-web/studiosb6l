import {makeSupportRobot} from './support-robot.mjs';

// The home shortcut and the original conversation share the same position.
const host=document.getElementById('b6l-support-robot');
if(host){
 const floater=document.createElement('button');
 floater.type='button';
 floater.className='b6l-support-floater';
 floater.hidden=true;
 floater.setAttribute('aria-controls','b6l-support-panel');
 floater.append(makeSupportRobot());
 const cue=document.createElement('button');
 cue.type='button';
 cue.className='b6l-support-cue';
 cue.hidden=true;
 cue.tabIndex=-1;
 cue.setAttribute('aria-hidden','true');
 document.body.append(floater,cue);
 let queued=0, wasOpen=false;
 const vv=window.visualViewport;
 const interactive='a[href],button,input,select,textarea,summary,iframe,video,[role="button"],[role="dialog"],[contenteditable]';
 const obstructed=(left,top,width,height=width)=>[.12,.5,.88].some(y=>[.12,.5,.88].some(x=>
   document.elementsFromPoint(left+width*x,top+height*y).some(node=>!floater.contains(node)&&!cue.contains(node)&&!host.contains(node)&&node.closest(interactive))
 ));
 const hide=()=>{floater.hidden=true;cue.hidden=true;host.classList.remove('b6l-support-anchored');};
 function refresh(){
  queued=0;
  const toggle=host.querySelector('.b6l-support-toggle');
  const dialog=document.querySelector('dialog[open], #b6l-door-intro[data-curtain]');
  if(!toggle||dialog){hide();return;}
  const open=toggle.getAttribute('aria-expanded')==='true';
  const scale=vv?.scale||1,h=vv?.height||innerHeight,w=vv?.width||innerWidth;
  const left=(vv?.offsetLeft||0)+10/scale, offset=vv?.offsetTop||0, s=64/scale;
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
  const lang=(host.lang||document.documentElement.lang||'en').toLowerCase().split('-')[0];
  const labels={pt:'Clica aqui e fala com o suporte',es:'Haz clic aquí y habla con soporte',en:'Click here to chat with support',fr:'Cliquez ici pour contacter l’assistance',de:'Hier klicken und mit dem Support sprechen',ja:'ここを押してサポートに相談',zh:'点击这里联系支持',ar:'اضغط هنا للتحدث مع الدعم',ru:'Нажмите здесь, чтобы связаться с поддержкой',uk:'Натисніть тут, щоб зв’язатися з підтримкою',ko:'여기를 눌러 지원팀과 대화하세요'};
  const cueLeft=left+s+8/scale,cueTop=y+5/scale;
  cue.textContent=labels[lang]||labels.en;
  cue.lang=lang;
  cue.dir=lang==='ar'?'rtl':'ltr';
  cue.style.left=cueLeft+'px';
  cue.style.top=cueTop+'px';
  cue.style.setProperty('--b6l-dock-scale',String(1/scale));
  cue.hidden=open||cueLeft+150/scale>(vv?.offsetLeft||0)+w-8/scale||
   obstructed(cueLeft,cueTop,150/scale,54/scale);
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

 cue.addEventListener('click',()=>{
   floater.focus({preventScroll:true});
   floater.click();
 });
 queue();
}
