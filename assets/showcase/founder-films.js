(()=>{'use strict';
const partCounts={'bella-cosi-bella-gala':6,'afrika-mama-yangu':3};
const msgs={en:['Loading film…','The film could not load. Try again.'],pt:['A carregar o filme…','Não foi possível carregar o filme. Tenta novamente.'],es:['Cargando película…','No se pudo cargar la película. Inténtalo de nuevo.'],fr:['Chargement du film…','Le film n’a pas pu être chargé. Réessayez.']};
const urls=new Set();
for(const button of document.querySelectorAll('button[data-b6l-film]')){
 const slug=button.dataset.b6lFilm;if(!Object.hasOwn(partCounts,slug))continue;
 const card=button.closest('article'),video=card.querySelector('video'),status=card.querySelector('[role=status]');
 button.addEventListener('click',async()=>{
   if(button.disabled)return;
   const messages=msgs[document.documentElement.lang.split('-')[0]]||msgs.en;
   button.disabled=true;status.hidden=false;status.textContent=messages[0];
   try{
     if(!video.src){
       const signal=typeof AbortSignal.timeout==='function'?AbortSignal.timeout(60000):undefined;
       const parts=await Promise.all(Array.from({length:partCounts[slug]},async(_,i)=>{
         const r=await fetch('/assets/showcase/'+slug+'-part-'+i+'.bin',{signal});
         if(!r.ok)throw Error('Film part unavailable');
         return await r.arrayBuffer();
       }));
       const url=URL.createObjectURL(new Blob(parts,{type:'video/mp4'}));urls.add(url);video.src=url;
     }
     video.controls=true;button.hidden=true;status.hidden=true;
     await video.play().catch(()=>{});
   }catch{status.textContent=messages[1];}
   finally{button.disabled=false;}
 });
}
addEventListener('pagehide',e=>{if(!e.persisted)for(const url of urls)URL.revokeObjectURL(url);});
})();