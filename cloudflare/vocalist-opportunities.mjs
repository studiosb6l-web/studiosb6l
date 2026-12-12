import instruments from './instrument-opportunities.mjs';
import {ACCOUNT_ORIGIN, WEBSITE_ORIGIN} from './auth-origins.mjs';
import {resolveSession} from './session-guard.mjs';
import {loadPaidMembership} from './paid-subscription-store.mjs';

export const LEGACY_APPLICATION='/oportunidades/candidatura/';
export const VOCALIST_OPPORTUNITIES='/oportunidades/vocalistas/';
export const VOCALIST_APPLICATIONS='/oportunidades/vocalistas/candidaturas/';
// Public metadata deliberately contains no application URL. The approved URL
// mapping is loaded only from authenticated server-side storage.
const vocals=[
 ['gothenburg','SE','Gothenburg','Gotemburgo','Opera chorus tenor','Tenor para coro de ópera','Permanent contract starting in July 2027.','Contrato permanente com início em julho de 2027.','13 Dec / 13 dez. 2026','2026-12-13T23:00:00Z'],
 ['new-york','US','New York','Nova Iorque','Metropolitan Opera Chorus','Coro da Metropolitan Opera','Regular and associate roles. No employment visa sponsorship.','Coro regular e associado. Sem patrocínio de visto de trabalho.','17 Dec / 17 dez. 2026','2026-12-18T05:00:00Z'],
 ['toronto','CA','Toronto','Toronto','Canadian Opera Company Chorus','Coro da Canadian Opera Company','Submit a résumé for the 2027–28 season.','Enviar currículo para a temporada 2027–28.','31 Dec / 31 dez. 2026','2027-01-01T05:00:00Z'],
 ['london','GB','London','Londres','Tenebrae Choir','Coro Tenebrae','General auditions for all voice types; soprano and bass associate artist openings. Fee not listed.','Audições gerais para todas as vozes; programa de artistas associados para soprano e baixo. Remuneração não indicada.','3 Jan / 3 jan. 2027','2027-01-03T23:30:00Z'],
 ['tokyo','JP','Tokyo','Tóquio','New National Theatre opera chorus','Coro de ópera do New National Theatre','Contract and roster auditions. University-level music training or equivalent.','Seleção para contratos e bolsa de cantores. Formação musical superior ou equivalente.','6 Jan / 6 jan. 2027','2027-01-06T15:00:00Z'],
 ['jundiai','BR','Jundiaí','Jundiaí','Municipal choir: four paid singer positions','Coro municipal: quatro vagas remuneradas','12-month contract. MEI or ME and two years of experience required.','Contrato de 12 meses. É necessário MEI ou ME e dois anos de experiência.','7 Jan / 7 jan. 2027','2027-01-08T03:00:00Z'],
 ['oslo','NO','Oslo','Oslo','Norwegian National Opera Chorus bass','Baixo para o coro da Ópera Nacional da Noruega','Permanent contract. Classical training and stage and chorus experience.','Contrato permanente. Formação clássica e experiência de palco e coro.','10 Jan / 10 jan. 2027','2027-01-10T23:00:00Z'],
 ['barcelona','ES','Barcelona','Barcelona','Celebrity Cruises: production vocalists','Celebrity Cruises: vocalistas de espetáculo','Pop/rock, R&B and musical theatre. Registration required. Fee not listed.','Pop/rock, R&B e teatro musical. Inscrição obrigatória. Remuneração não indicada.','Audition: 20 Jan / Audição: 20 jan. 2027','2027-01-20T11:00:00Z'],
];
const posts=[...vocals,...instruments];
// Public catalogue IDs only; keep protected destination data outside this export.
export const publicOpportunityIds=()=>posts.map(row=>({id:row[0],title:row[5],expires:row[9],section:row[10]||'voice'}));
const sections=[['voice','Vocalists','Vocalistas'],['db','String double bass','Contrabaixo de cordas'],['cl','Clarinet','Clarinete'],['tb','Trombone','Trombone'],['pno','Piano for venues and events','Piano para espaços e eventos'],['aud','Sound and technical production','Som e produção técnica'],['teach','Music teaching','Ensino de música'],['cond','Conducting and music direction','Maestros e direção musical'],['film','Film, television and games','Cinema, televisão e jogos'],['stu','Studio and recording','Estúdio e gravação'],['stage','Stage and touring','Palco e digressões'],['hot','Hotels and resort events','Hotéis e eventos em resorts'],['air','Airlines and inflight entertainment','Aviação e entretenimento de bordo'],['cruise','Cruise ships','Cruzeiros']];
const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const flag=code=>code==='UN'?'🌐':String.fromCodePoint(...[...code].map(c=>127397+c.charCodeAt(0)));
function respond(body,status=200,privatePage=false) {
 return new Response(body,{status,headers:{
  'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store',
  'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
  ...(privatePage?{'X-Robots-Tag':'noindex, nofollow'}:{})
 }});
}
function secureDestination(map,id){
 try{
  if(!map||!Object.hasOwn(map,id)||typeof map[id]!=='string'||map[id].length>1400)return null;
  const u=new URL(map[id]);
  const hosts={'gothenburg':'opera.varbi.com','new-york':'www.musicalartists.org','toronto':'www.caea.com','london':'www.tenebrae-choir.com','tokyo':'www.nntt.jac.go.jp','jundiai':'jundiai.sp.gov.br','oslo':'www.muvac.com','barcelona':'www.celebritycruisesentertainment.com'};
  return u.protocol==='https:'&&(!hosts[id]||u.hostname===hosts[id])&&!u.port&&!u.username&&!u.password?u.href:null;
 }catch{return null;}
}
async function destinationsFromDatabase(env,now){
 const rows=await env.DB.prepare('SELECT id, destination, expires_at FROM opportunity_application_links WHERE expires_at>? LIMIT 150').bind(now).all();
 return Object.fromEntries((rows.results||[]).map(r=>[r.id,[r.destination,new Date(r.expires_at).toISOString()]]));
}
export async function vocalistOpportunities(request,env={},now=Date.now()){
 const url=new URL(request.url),legacy=url.pathname===LEGACY_APPLICATION,apply=legacy||url.pathname===VOCALIST_APPLICATIONS,pt=url.searchParams.get('lang')==='pt';
 if(url.origin!==ACCOUNT_ORIGIN||env.PREVIEW_ISOLATED==='true'||env.STOP_SERVICE==='true')return respond('Unavailable',503,true);
 if(request.method!=='GET')return respond('Method not allowed',405,true);
 if(request.headers.get('Origin')&&request.headers.get('Origin')!==ACCOUNT_ORIGIN)return respond('Forbidden',403,true);
 const tr=(en,portuguese)=>pt?portuguese:en;
 const lang=pt?'?lang=pt':'';
 const title=tr('Music jobs and auditions worldwide','Vagas e audições de música no mundo');
 const directory=WEBSITE_ORIGIN+'/oportunidades/musica/'+(pt?'pt/':'');
 const back=apply?directory:WEBSITE_ORIGIN+(pt?'/oportunidades/pt/':'/oportunidades/');
 const shell=body=>'<!doctype html><html lang="'+(pt?'pt':'en')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+' | STUDIOSB6L</title><style>body{background:#101827;color:#eee;font:16px/1.5 system-ui;margin:0}main{max-width:820px;margin:auto;padding:20px}a,h1{color:#f4d18c}article{padding:14px 18px;margin:12px 0;border:1px solid #6d5835;border-radius:12px;background:#172132}h2,p{margin:5px 0}h2{font-size:1.15rem}nav{display:flex;justify-content:space-between;gap:12px}.cta{display:inline-block;margin:12px 0;padding:9px 16px;border:1px solid #c5a468;border-radius:8px}.location{font-size:clamp(1.3rem,3vw,1.7rem);font-weight:850;color:#f4d18c;line-height:1.2;margin:0 0 .45rem}.job-title{font-size:1.2rem;font-weight:800;margin:0 0 .45rem}.prominent{font-size:1.06rem;font-weight:750}.details{margin:.35rem 0}.deadline{font-size:1.05rem}.urgent-badge{display:inline-block;background:#5d141b;color:#fff4e8;font-size:.95rem;font-weight:900;padding:.2rem .55rem;border-radius:.32rem;margin:0 0 .5rem;letter-spacing:.04em}</style><main><nav><a href="'+escape(back)+'">STUDIOSB6L</a><a href="'+url.pathname+(pt?'':'?lang=pt')+'">'+(pt?'English':'Português')+'</a></nav><h1>'+title+'</h1>'+body+'</main></html>';
 let destinations=null;
 if(apply){
  try{
   const session=await resolveSession(request,env);
   const membership=session&&!['owner','visitor'].includes(session.role)&&await loadPaidMembership(session.userId,env,now);
   if(membership?.paymentVerified!==true||!['PRO','MASTER_PRO','PRO_BUSINESS'].includes(membership.plan)){
    return respond(shell('<p>'+tr('An active PRO, Intermediate or PRO Business subscription is required. Sign in, then come back to this page.','É necessária uma subscrição ativa PRO, Intermédio ou PRO Business. Inicia sessão e volta a esta página.')+'</p><a class="cta" href="/conta/'+lang+'">'+tr('Sign in or see plans','Iniciar sessão ou ver planos')+'</a>'),session?403:401,true);
   }
   if(legacy){
    const id=url.searchParams.get('id')||'';
    const map=env.LEGACY_APPLICATION_LINKS?JSON.parse(env.LEGACY_APPLICATION_LINKS):await destinationsFromDatabase(env,now);
    if(!/^(?:jobtech-\d{1,20}|official-[a-z0-9-]{1,100})$/.test(id)||!map||!Object.hasOwn(map,id))return respond(shell('<p>'+tr('Application link unavailable.','Link de candidatura indisponível.')+'</p>'),404,true);
    const record=map[id];
    if(!Array.isArray(record)||!(Date.parse(record[1])>now))return respond(shell('<p>'+tr('Application closed.','O prazo da candidatura terminou.')+'</p>'),404,true);
    const target=new URL(record[0]);
    if(target.protocol!=='https:'||target.username||target.password||target.port)return respond('Unavailable',404,true);
    return respond(shell('<p><a rel="noopener noreferrer" href="'+escape(target.href)+'">'+tr('Official application','Candidatura oficial')+'</a></p>'),200,true);
   }
   destinations=Object.fromEntries(Object.entries(await destinationsFromDatabase(env,now)).map(([id,[link]])=>[id,link]));
   if(env.VOCALIST_APPLICATION_LINKS){const seed=JSON.parse(env.VOCALIST_APPLICATION_LINKS);destinations={...seed,...destinations};}
   if(!destinations||typeof destinations!=='object'||Array.isArray(destinations))return respond(shell('<p>'+tr('Application links are temporarily unavailable.','Links de candidatura temporariamente indisponíveis.')+'</p>'),503,true);
  }catch{return respond(shell('<p>'+tr('Application links are temporarily unavailable.','Links de candidatura temporariamente indisponíveis.')+'</p>'),503,true);}
 }
 const urgent=new Set(posts.filter(row=>/^\d/.test(row[8])&&Date.parse(row[9])>now&&Date.parse(row[9])-now<15*86400000).sort((a,b)=>Date.parse(a[9])-Date.parse(b[9])).slice(0,3).map(row=>row[0]));
 const groups=sections.map(([key,en,port])=>{
 const cards=posts.filter(row=>(row[10]||'voice')===key&&Date.parse(row[9])>now).map(row=>{
  const [id,code,city,cityPt,job,jobPt,summary,summaryPt,date]=row;
  const destination=apply?secureDestination(destinations,id):null;
  const description=tr(summary,summaryPt);
  const knownPay=/(?:[£€]|[$]|\bPLN\s?\d|\bAUD\s?\d)/.test(description);
  const close=Date.parse(row[9]);
  const hasDeadline=/^\d/.test(date);
  const badge=urgent.has(id)?'<p class="urgent-badge">'+tr('URGENT','URGENTE')+'</p>':'';
  return '<article data-expires="'+escape(row[9])+'"'+(hasDeadline?' data-deadline="'+close+'"':'')+'><p class="location">'+flag(code)+' '+escape(tr(city,cityPt))+'</p>'+badge+'<h3 class="job-title">'+escape(tr(job,jobPt))+'</h3>'+(description?'<p class="details">'+(knownPay?'<strong class="prominent">'+escape(description)+'</strong>':escape(description))+'</p>':'')+'<p class="deadline"><strong>'+escape(date)+'</strong></p>'+(destination?'<p><a rel="noopener noreferrer" href="'+escape(destination)+'">'+tr('Official application','Candidatura oficial')+'</a></p>':'')+'</article>';
 });
 return !cards.length?'':'<section id="'+key+'"><h2>'+tr(en,port)+'</h2>'+cards.join('')+'</section>';
 }).join('');
 const entry=apply?'':'<p>'+tr('Application links are reserved for active PRO, Intermediate and PRO Business subscribers.','Os links de candidatura são reservados a subscritores ativos PRO, Intermédio e PRO Business.')+'</p><a class="cta" href="'+VOCALIST_APPLICATIONS+lang+'">'+tr('Subscriber application links','Candidaturas para subscritores')+'</a>';
 return respond(shell(entry+(groups||'<p>'+tr('No current calls.','Sem anúncios ativos.')+'</p>')),200,apply);
}
