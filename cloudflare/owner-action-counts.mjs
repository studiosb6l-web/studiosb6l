const origins = new Set([
  'https://www.studiosb6l.com',
  'https://studiosb6l-artists-api.studiosb6l.workers.dev'
]);
export const ownerActionPath = '/api/site-action-count';
const kinds = Object.freeze({p:'pages',w:'windows',s:'searches'});
const budget = 5000;
const day = (now = Date.now()) => new Intl.DateTimeFormat('sv-SE',{
  timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'
}).format(now);

async function smallCode(request) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  try {
    let n=0, code;
    for (;;) {
      const {value,done}=await reader.read();
      if(done) return n===1 ? code : null;
      if(n+value.byteLength>1){ void reader.cancel().catch(()=>{}); return null; }
      if(value.byteLength){n+=1;code=String.fromCharCode(value[0]);}
    }
  } finally { reader.releaseLock(); }
}

export async function collectOwnerAction(request, env) {
  const origin=request.headers.get('Origin');
  const headers={'Cache-Control':'no-store','Vary':'Origin'};
  const respond=status=>new Response(null,{status,headers});
  if(!origins.has(origin))return respond(403);
  headers['Access-Control-Allow-Origin']=origin;
  if(request.method!=='POST')return respond(405);
  if(env.OWNER_COUNTER_ENABLED!=='true'||env.STOP_SERVICE==='true'||!env.DB)return respond(503);
  if(new URL(request.url).search || !/^text\/plain(?:;\s*charset=utf-8)?$/i.test(request.headers.get('Content-Type')||''))return respond(400);
  const code=await smallCode(request);
  if(!Object.hasOwn(kinds,code))return respond(400);
  const field=kinds[code];
  // Fixed SQL identifiers only, one keyed row per day; no user or URL data.
  await env.DB.prepare(`INSERT INTO owner_action_counts(day,${field}) VALUES(?,1)
    ON CONFLICT(day) DO UPDATE SET ${field}=${field}+1
    WHERE pages+windows+searches < ?`).bind(day(),budget).run();
  return respond(204);
}

export async function readOwnerActionCounts(env, now) {
  if(env.OWNER_COUNTER_ENABLED!=='true'||!env.DB)return null;
  try {
    const date=day(now);
    const row=await env.DB.prepare(
      'SELECT COALESCE(SUM(pages),0) AS pages, COALESCE(SUM(windows),0) AS windows, COALESCE(SUM(searches),0) AS searches, COALESCE(SUM(CASE WHEN day=? THEN pages ELSE 0 END),0) AS today_pages, COALESCE(SUM(CASE WHEN day=? THEN windows ELSE 0 END),0) AS today_windows, COALESCE(SUM(CASE WHEN day=? THEN searches ELSE 0 END),0) AS today_searches FROM owner_action_counts'
    ).bind(date,date,date).first();
    const values=['pages','windows','searches','today_pages','today_windows','today_searches'].map(k=>row?.[k]);
    return values.every(v=>Number.isSafeInteger(v)&&v>=0)?values:null;
  }catch{return null;}
}

export function ownerActionSummary(values, manualBalance) {
  const format=new Intl.NumberFormat('pt-PT');
  const baseline=/^\d{1,8}$/.test(manualBalance??'') ? Number(manualBalance) : 0;
  const table=values && ['Páginas abertas','Janelas abertas','Consultas feitas'].map((label,i)=>
    '<tr><th scope="row">'+label+'</th><td>'+format.format(values[i+3])+'</td><td>'+format.format(values[i])+'</td></tr>').join('');
  return '<section><h2>Contador próprio</h2>'+(baseline ? '<p>Saldo inicial manual: <strong>'+format.format(baseline)+'</strong>. Não é tráfego medido.</p>' : '')+
    (table?'<p>Total com saldo inicial: <strong>'+format.format(baseline+values[0]+values[1]+values[2])+
      '</strong></p><table><thead><tr><th>Ação</th><th>Hoje</th><th>Desde a ativação</th></tr></thead><tbody>'+table+'</tbody></table>'+
      '<p>Conta ações, não visitantes únicos. Contagem limitada a páginas ligadas e com consentimento; pode parar ao atingir o limite diário.</p>':
      '<p>Contagem ainda indisponível. O saldo manual não indica visitas.</p>')+'</section>';
}

export const publicActionTotalPath='/api/site-action-total';
export async function readPublicActionTotal(request,env){
  const origin=request.headers.get('Origin');
  const headers={'Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff'};
  if(!origins.has(origin))return new Response(null,{status:403,headers});
  headers['Access-Control-Allow-Origin']=origin;
  if(request.method!=='GET'||new URL(request.url).search)return new Response(null,{status:405,headers});
  const reference=env.OWNER_COUNTER_MANUAL_BALANCE;
  if(env.OWNER_COUNTER_PUBLIC!=='true'||env.STOP_SERVICE==='true'||!/^\d{1,8}$/.test(reference??''))
    return new Response(null,{status:404,headers});
  const values=await readOwnerActionCounts(env);
  if(!values)return new Response(null,{status:503,headers});
  const total=Number(reference)+values[0]+values[1]+values[2];
  if(!Number.isSafeInteger(total))return new Response(null,{status:503,headers});
  return Response.json({total},{headers:{...headers,'Cache-Control':'public, max-age=120'}});
}
