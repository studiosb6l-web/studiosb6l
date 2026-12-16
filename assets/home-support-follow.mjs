import {makeSupportRobot} from './support-robot.mjs';

// A small shortcut to the existing chat; the chat itself stays in the page.
const host=document.getElementById('b6l-support-robot');
if(host){
 const floater=document.createElement('button');
 floater.type='button';
 floater.className='b6l-support-floater';
 floater.hidden=true;
 floater.setAttribute('aria-controls','b6l-support-panel');
 floater.append(makeSupportRobot());
 document.body.append(floater);
 const vv=window.visualViewport;
 const interactive='a[href],button,input,select,textarea,summary,iframe,video,[role="button"],[role="dialog"],[contenteditable]';
 const obstructed=(left,top,size)=>[.12,.5,.88].some(y=>[.12,.5,.88].some(x=>
   document.elementsFromPoint(left+size*x,top+size*y).some(node=>!floater.contains(node)&&node.closest(interactive))
 ));
 let queued=0;
 function refresh(){
  queued=0;
  const toggle=host.querySelector('.b6l-support-toggle');
  const dialog=document.querySelector('dialog[open], #b6l-door-intro[data-curtain]');
  if(!toggle||toggle.getAttribute('aria-expanded')==='true'||dialog){floater.hidden=true;return;}
  const scale=vv?.scale||1,h=vv?.height||innerHeight;
  const left=(vv?.offsetLeft||0)+10/scale, offset=vv?.offsetTop||0, s=48/scale;
  const lane=[.57,.43,.70,.31,.80,.20].map(f=>offset+h*f);
  const y=lane.find(top=>top+s<offset+h-12/scale&&!obstructed(left,top,s));
  if(y===undefined){floater.hidden=true;return;}
  floater.setAttribute('aria-label',toggle.textContent.trim());
  floater.lang=host.lang;
  floater.style.left=left+'px';
  floater.style.top=y+'px';
  floater.style.setProperty('--b6l-dock-scale',String(1/scale));
  floater.hidden=false;
 }
 const queue=()=>{if(!queued)queued=requestAnimationFrame(refresh);};
 for(const target of [window,vv]) if(target) for(const event of ['scroll','resize'])target.addEventListener(event,queue,{passive:true});
 addEventListener('pageshow',queue);
 document.addEventListener('toggle',queue,true);
 document.addEventListener('pointerup',queue,{passive:true});
 const mutation=new MutationObserver(queue);
 mutation.observe(host,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-expanded','lang']});
 const curtain=document.querySelector('#b6l-door-intro');
 if(curtain)mutation.observe(curtain,{attributes:true,attributeFilter:['data-curtain','hidden']});
 floater.addEventListener('click',()=>host.querySelector('.b6l-support-toggle')?.click());
 queue();
}
