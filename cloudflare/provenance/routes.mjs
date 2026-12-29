const ACCOUNT_ORIGIN='https://studiosb6l-artists-api.studiosb6l.workers.dev';
// Integrity seal independent of C2PA. No external timestamp requests.
const website = 'https://www.studiosb6l.com';
const version = 'studiosb6l.integrity.v1';
const encoder = new TextEncoder();
const hashPattern = /^[a-f0-9]{64}$/;
const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const isrcPattern = /^QT9BX[0-9]{7}$/;
const kidPattern = /^[A-Za-z0-9_-]{1,60}$/;
const algorithm = {name:'ECDSA',namedCurve:'P-256'};
const signing = {name:'ECDSA',hash:'SHA-256'};
const base = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
function respond(body,status=200,extra={}) {
  return new Response(JSON.stringify(body),{status,headers:{...base,'Content-Type':'application/json; charset=utf-8',...extra}});
}
const escape = s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const encode = b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');
const decode = s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
export const isProvenancePath = p => p === '/.well-known/studiosb6l-pubkey.json' || p === '/verify' || p.startsWith('/verify/') || p.startsWith('/api/provenance/');
export function provenanceMode(env,url){
  if(env.STOP_SERVICE==='true'||!env.PROVENANCE_DB||env.PROVENANCE_DB===env.DB)return null;
  if(env.PREVIEW_ISOLATED==='true'&&env.PROVENANCE_TEST_ENABLED==='true')return 'test';
  if(env.PREVIEW_ISOLATED==='true'||env.PROVENANCE_TEST_ENABLED==='true')return null;
  if(env.PROVENANCE_ENABLED==='true'&&env.PROVENANCE_DEPLOYMENT_VERIFIED==='true'&&new URL(url).origin===ACCOUNT_ORIGIN&&typeof env.PROVENANCE_RATE_LIMIT?.limit==='function')return 'live';
  return null;
}
async function allowLive(env,request,path){
  const key=request.headers.get('CF-Connecting-IP');
  if(!key||key.length>64)return false;
  return (await env.PROVENANCE_RATE_LIMIT.limit({key:(path.endsWith('/seals')?'issue:':'read:')+key})).success===true;
}
async function config(env) {
  const keys = JSON.parse(env.PROVENANCE_PUBLIC_KEYS_JSON??'null');
  if(!Array.isArray(keys)||!keys.length||keys.length>10||new Set(keys.map(k=>k?.kid)).size!==keys.length) throw Error();
  return keys.map(k=>{
    if(k?.kty!=='EC'||k.crv!=='P-256'||!kidPattern.test(k.kid)||'d' in k||![k.x,k.y].every(v=>typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v)))throw Error();
    return {kty:'EC',crv:'P-256',x:k.x,y:k.y,kid:k.kid,use:'sig',alg:'ES256',key_ops:['verify']};
  });
}
async function boundedJSON(request) {
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')??'')||!request.body)throw Error();
  const reader=request.body.getReader();const parts=[];let n=0;
  try {
    for(;;){const {value,done}=await reader.read();if(done)break;n+=value.length;if(n>2048){await reader.cancel();throw Error();}parts.push(value);}
  } finally {reader.releaseLock();}
  const b=new Uint8Array(n);let offset=0;for(const p of parts){b.set(p,offset);offset+=p.length;}
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error();return data;
}
async function verify(row,keys,testOnly) {
  if(!row||typeof row.manifest_json!=='string'||row.manifest_json.length>8192||typeof row.signature!=='string'||!/^[A-Za-z0-9_-]{86}$/.test(row.signature))return null;
  try{
    const m=JSON.parse(row.manifest_json);
    const jwk=keys.find(k=>k.kid===m.kid);
    if(!jwk||m.schema!==version||m.issuer!=='STUDIOSB6L'||m.test_only!==testOnly||m.id!==row.id||m.hash_sha256!==row.hash_sha256||m.isrc!==row.isrc||m.title!==row.title||m.timestamp_utc!==row.created_at||m.timestamp_status!=='not_attested'||row.timestamp_receipt!==null)return null;
    const key=await crypto.subtle.importKey('jwk',jwk,algorithm,false,['verify']);
    if(!await crypto.subtle.verify(signing,key,decode(row.signature),encoder.encode(row.manifest_json)))return null;
    return m;
  }catch{return null;}
}
function page(row,m,status=200){
  const label=m?.test_only?'TESTE':'INTEGRIDADE';
  const goldBadge=`<svg role="img" aria-label="STUDIOSB6L Verified · integridade" viewBox="0 0 204 48" width="204" height="48"><rect x="1" y="1" width="202" height="46" rx="8" fill="#141823" stroke="#c89c54"/><path d="M24 7 37 12v10c0 8-5.3 13-13 18-7.7-5-13-10-13-18V12z" fill="#2b241f" stroke="#ecc47b"/><path d="m17.5 22.5 4.5 4.5 8.5-9" fill="none" stroke="#f9d899" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><text x="47" y="20" fill="#f9d899" font-family="system-ui,sans-serif" font-size="12" font-weight="700">STUDIOSB6L VERIFIED</text><text x="47" y="34" fill="#f4ede2" font-family="system-ui,sans-serif" font-size="9" letter-spacing="1">${label}</text></svg>`;
  const block=m?`${goldBadge}<dl>
  <dt>Título</dt><dd>${escape(m.title)}</dd><dt>Artista</dt><dd>${escape(m.artist)}</dd>
  <dt>ISRC indicado no registo</dt><dd>${escape(m.isrc)}</dd><dt>IPI</dt><dd>${escape(m.ipi)}</dd>
  <dt>SHA-256</dt><dd><code>${escape(m.hash_sha256)}</code></dd>
  <dt>Data do registo interno (UTC)</dt><dd>${escape(m.timestamp_utc)}</dd>
  <dt>Carimbo externo</dt><dd>Não atestado</dd><dt>Assinatura do manifesto</dt><dd>${m.test_only?"Válida no ambiente de teste":"Válida"}</dd></dl>
  <p>Identificador do selo: <code>${escape(row.id)}</code></p>`:'<p>Não foi encontrado um registo verificável.</p>';
  return new Response(`<!doctype html><html lang="pt-PT"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Verificar integridade | STUDIOSB6L</title><style>body{background:#121216;color:#f5f2ea;font:1rem/1.6 system-ui;margin:0;padding:2rem}main{max-width:45rem;margin:auto}strong,h1{color:#e2c375}dd{margin:0 0 .75rem;overflow-wrap:anywhere}dt{font-weight:bold}</style><main><p>STUDIOSB6L</p><h1>Verificação de integridade</h1>${block}<p>A assinatura verifica o registo, não autoria, origem, ou data de criação. Não é uma credencial C2PA. Verifica no Raio-X se o teu áudio corresponde ao ficheiro registado pela STUDIOSB6L.</p></main></html>`,{status,headers:{...base,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}});
}
const payload=row=>({id:row.id,manifest_json:row.manifest_json,signature:row.signature});
export async function provenanceRoute(request,env,{owner}={}) {
  const mode=provenanceMode(env,request.url);
  if(!mode)return respond({error:'not_found'},404);
  const testOnly=mode==='test';
  const u=new URL(request.url),path=u.pathname,origin=request.headers.get('Origin');
  const publicApi=[ '/api/provenance/status','/api/provenance/lookup','/.well-known/studiosb6l-pubkey.json'].includes(path);
  const cors=publicApi&&origin===website?{'Access-Control-Allow-Origin':website,Vary:'Origin'}:{Vary:'Origin'};
  const json=(body,status=200)=>respond(body,status,cors);
  if(publicApi&&origin&&origin!==website&&origin!==u.origin)return json({error:'forbidden'},403);
  if(path==='/api/provenance/lookup'&&request.method==='OPTIONS'&&origin===website)
    return new Response(null,{status:204,headers:{...base,...cors,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type'}});
  try {
    if(!testOnly&&!await allowLive(env,request,path))return json({error:'rate_limited'},429);
    const keys=await config(env),db=env.PROVENANCE_DB;
    if(!testOnly&&(await db.prepare("SELECT mode FROM provenance_environment WHERE id=1").first())?.mode!=='live')return json({error:'unavailable'},503);
    if(path==='/api/provenance/status'&&request.method==='GET'){
      const sameOrigin=!origin||origin===u.origin;
      return json({enabled:true,test_only:testOnly,can_issue:!!(sameOrigin&&env.PROVENANCE_SIGNING_KEY_JWK&&owner&&await owner(request))});
    }
    if(path==='/.well-known/studiosb6l-pubkey.json'&&request.method==='GET')return json({keys});
    if(path==='/api/provenance/seals'&&request.method==='POST') {
      if(origin!==u.origin||request.headers.get('Sec-Fetch-Site')==='cross-site'||!owner||!await owner(request))return json({error:'forbidden'},403);
      let body;try{body=await boundedJSON(request);}catch{return json({error:'invalid_body'},400);}
      if(Object.keys(body).some(k=>!['hash_sha256','title','isrc'].includes(k)))return json({error:'invalid_fields'},400);
      const {hash_sha256}=body,title=typeof body.title==='string'?body.title.trim().normalize('NFC'):'',isrc=typeof body.isrc==='string'?body.isrc.replace(/-/g,'').trim().toUpperCase().replace(/^US(?=QT9BX)/,''):'';
      if(typeof hash_sha256!=='string'||!hashPattern.test(hash_sha256)||!title||title.length>120||/[\p{Cc}\p{Cf}]/u.test(title)||!isrcPattern.test(isrc))return json({error:'invalid_metadata'},400);
      const prior=await db.prepare('SELECT * FROM provenance_seals WHERE hash_sha256=?').bind(hash_sha256).first();
      if(prior)return await verify(prior,keys,testOnly)&&prior.title===title&&prior.isrc===isrc?json(payload(prior)):json({error:'record_conflict'},409);
      const jwk=JSON.parse(env.PROVENANCE_SIGNING_KEY_JWK??'null');
      if(!jwk?.d||!keys.some(k=>k.kid===jwk.kid&&k.x===jwk.x&&k.y===jwk.y))return json({error:'signer_unavailable'},503);
      const id=crypto.randomUUID(),created_at=new Date().toISOString();
      const manifest_json=JSON.stringify({schema:version,id,kid:jwk.kid,issuer:'STUDIOSB6L',test_only:testOnly,scope:'file_integrity_only',isni:testOnly?'TESTE-NAO-ATRIBUIDO':'',hash_sha256,title,isrc,artist:'BANDA 6 LATINOS',rights_owner:'Benvindo Pereira da Silva Ferreira',ipi:'01336223379',ddex_party_id:'PA-DPIDA-2026102401-9',timestamp_utc:created_at,timestamp_status:'not_attested'});
      const key=await crypto.subtle.importKey('jwk',jwk,algorithm,false,['sign']);
      const signature=encode(await crypto.subtle.sign(signing,key,encoder.encode(manifest_json)));
      const row={id,isrc,title,hash_sha256,manifest_json,signature,created_at,timestamp_receipt:null};
      if(!await verify(row,keys,testOnly))return json({error:'signer_unavailable'},503);
      const inserted=await db.prepare('INSERT INTO provenance_seals(id,isrc,title,hash_sha256,manifest_json,signature,created_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(hash_sha256) DO NOTHING').bind(id,isrc,title,hash_sha256,manifest_json,signature,created_at).run();
      if(inserted.meta?.changes===1)return json(payload(row),201);
      const existing=await db.prepare('SELECT * FROM provenance_seals WHERE hash_sha256=?').bind(hash_sha256).first();
      return await verify(existing,keys,testOnly)&&existing.isrc===isrc&&existing.title===title?json(payload(existing)):json({error:'record_conflict'},409);
    }
    if(path==='/api/provenance/lookup'&&request.method==='POST'){
      let b;try{b=await boundedJSON(request);}catch{return json({error:'invalid_body'},400);}
      if(Object.keys(b).length!==1||typeof b.hash_sha256!=='string'||!hashPattern.test(b.hash_sha256))return json({error:'invalid_hash'},400);
      const row=await db.prepare('SELECT * FROM provenance_seals WHERE hash_sha256=?').bind(b.hash_sha256).first();
      if(!row)return json({error:'not_found'},404);
      if(!await verify(row,keys,testOnly))return json({error:'invalid_record'},503);
      return json(payload(row));
    }
    if(path.startsWith('/verify/')&&request.method==='GET'){
      const id=path.slice('/verify/'.length);
      if(!uuidPattern.test(id))return page(null,null,404);
      const row=await db.prepare('SELECT * FROM provenance_seals WHERE id=?').bind(id).first();
      if(!row)return page(null,null,404);
      const m=await verify(row,keys,testOnly);return m?page(row,m):page(null,null,503);
    }
    return json({error:'not_found'},404);
  }catch{return json({error:'unavailable'},503);}
}
