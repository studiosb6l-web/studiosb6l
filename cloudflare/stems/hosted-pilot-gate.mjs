// Access gate for the isolated mobile QA origin only. It is not wired into production.
// The protected app must still validate its own STUDIO session and account ownership.
const ALLOWED_HOST='studiosb6l-mesa-ensaio.studiosb6l.workers.dev';
const COOKIE='__Host-mesa-qa';
const FORMAT=/^[A-Za-z0-9_-]{43}$/;
const HEX=/^[a-f0-9]{64}$/;
const enc=new TextEncoder();
const privateHeaders={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const closed=()=>new Response('Not found',{status:404,headers:privateHeaders});
const bytes=x=>Uint8Array.from(x.match(/.{2}/g), n=>parseInt(n,16));
const hex=x=>Array.from(new Uint8Array(x),n=>n.toString(16).padStart(2,'0')).join('');

function equalFixed(a,b){
 if(a.length!==b.length)return false;
 let v=0;for(let i=0;i<a.length;i++)v|=a[i]^b[i];return v===0;
}
async function key(s){return crypto.subtle.importKey('raw',bytes(s),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);}
async function signature(k,p){return hex(await crypto.subtle.sign('HMAC',k,enc.encode(p)));}
const getCookie=r=>r.headers.get('Cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);

export async function mesaHostedGate(request,env,app,now=Math.floor(Date.now()/1000)){
 const u=new URL(request.url);
 if(u.origin!=='https://'+ALLOWED_HOST||env.MESA_QA_PRIVATE!=='true'||env.STOP_SERVICE==='true'||
    !HEX.test(env.MESA_QA_INVITE_HASH??'')||!HEX.test(env.MESA_QA_SESSION_KEY??'')||
    env.MESA_QA_INVITE_HASH===env.MESA_QA_SESSION_KEY||
    typeof app!=='function')return closed();
 const end=Number(env.MESA_QA_EXPIRES_AT);
 if(!Number.isSafeInteger(end)||end<=now||end>now+86400)return closed();
 // Crawlers may read only this policy; they do not get an app route or session.
 if(u.pathname==='/robots.txt'&&request.method==='GET'&&!u.search){
  return new Response('User-agent: *\nDisallow: /\n',{headers:{...privateHeaders,'Content-Type':'text/plain; charset=utf-8'}});
 }
 const k=await key(env.MESA_QA_SESSION_KEY);
 if(u.pathname==='/api/mesa-qa/unlock'){
  // Invite is pasted on a QA-only page and POSTed, never put in a query/cookie.
  if(u.search||request.method!=='POST'||request.headers.get('Origin')!==u.origin||
     request.headers.get('Content-Type')!=='text/plain'||!request.body||
     typeof env.MESA_QA_LIMIT?.limit!=='function')return closed();
  const ip=request.headers.get('CF-Connecting-IP');
  if(!ip||!(await env.MESA_QA_LIMIT.limit({key:'unlock:'+ip})).success)return closed();
  const reader=request.body.getReader(),data=new Uint8Array(43);let n=0;
  try{
   for(;;){const {done,value}=await reader.read();if(done)break;
    if(n+value.byteLength>data.length){void reader.cancel().catch(()=>{});return closed();}
    data.set(value,n);n+=value.byteLength;
   }
  }finally{reader.releaseLock();}
  if(n!==43||!FORMAT.test(new TextDecoder().decode(data))||
     !equalFixed(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),bytes(env.MESA_QA_INVITE_HASH)))return closed();
  const exp=Math.min(end,now+1800),payload='v1.'+exp+'.'+crypto.randomUUID();
  const token=payload+'.'+await signature(k,payload);
  return new Response(null,{status:204,headers:{...privateHeaders,
   'Set-Cookie':COOKIE+'='+token+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='+(exp-now)}});
 }
 const raw=getCookie(request);
 const ok=/^(v1\.([0-9]{10})\.[a-f0-9-]{36})\.([a-f0-9]{64})$/.exec(raw??'');
 if(!ok||Number(ok[2])<=now||Number(ok[2])>end||
    !await crypto.subtle.verify('HMAC',k,bytes(ok[3]),enc.encode(ok[1])))return closed();
 const result=await app(request,env);
 const headers=new Headers(result.headers);
 for(const [name,value] of Object.entries(privateHeaders))headers.set(name,value);
 return new Response(result.body,{status:result.status,headers});
}
