const AVAILABILITY='https://studiosb6l-artists-api.studiosb6l.workers.dev/api/stems/trial/availability';
const copy={
 pt:['Testar Grátis','Testar Grátis a Mesa (Sem Cartão)','Carrega a tua faixa, ouve o resultado na tua própria música e decide depois.'],
 en:['Free trial','Try the Mesa for free (no card)','Upload your own track, listen to the result and decide later.']
};
export function updateTrialHero(doc,requested){
 const lang=requested?.toLowerCase().split('-')[0]==='pt'?'pt':'en';
 const ids=['b6l-mesa-trial-nav','b6l-mesa-trial-action','b6l-mesa-trial-line'];
 const dest='/conta/?tipo=visitor&flow=stems_trial&lang='+lang+'#registration-panel';
 for(const [i,id] of ids.entries()){
  const el=doc.getElementById(id);
  if(!el)continue;
  el.textContent=copy[lang][i];
  if(i<2)el.setAttribute('href',dest);
 }
}
export async function revealTrialHero(doc,fetcher,location){
 const p=doc.getElementById('b6l-mesa-trial-top'), n=doc.getElementById('b6l-mesa-trial-nav');
 if(!p||!n)return false;
 try{
  const r=await fetcher(AVAILABILITY,{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4000)});
  if(!r.ok||!r.headers.get('content-type')?.startsWith('application/json'))return false;
  const j=await r.json();
  if(j?.available!==true)return false;
  const initial=new URLSearchParams(location.search).get('lang')||doc.documentElement.lang;
  updateTrialHero(doc,initial);p.hidden=false;n.hidden=false;return true;
 }catch{return false;}
}
if(typeof document!=='undefined'){
 revealTrialHero(document,fetch,location).then(shown=>{
  if(shown)new MutationObserver(()=>updateTrialHero(document,document.documentElement.lang))
     .observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 });
}
