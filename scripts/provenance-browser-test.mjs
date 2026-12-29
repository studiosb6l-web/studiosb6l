import {createRequire} from 'node:module';
import http from 'node:http';
import fs from 'node:fs/promises';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const fixture=new Uint8Array([82,73,70,70,40,0,0,0,87,65,86,69,102,109,116,32,16,0,0,0,1,0,2,0,128,187,0,0,0,101,4,0,6,0,24,0,100,97,116,97,4,0,0,0,0,0,0,0]);
const hash=createHash('sha256').update(fixture).digest('hex');
const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
const pub={...await crypto.subtle.exportKey('jwk',keys.publicKey),kid:'browser-test'};
const priv={...await crypto.subtle.exportKey('jwk',keys.privateKey),kid:pub.kid};
const {Miniflare}=createRequire(import.meta.url)(process.env.MINIFLARE_MODULE||'miniflare');
const read = p => fs.readFile(new URL(p,import.meta.url));
const code=await read('../cloudflare/provenance/routes.mjs');
const mf=new Miniflare({modules:true,script:code.toString()+`\nexport default {fetch(request,env){return provenanceRoute(request,env,{owner:async req=>req.headers.get('X-Local-Test-Owner')==='fixture-only'})}};`,compatibilityDate:'2025-06-01',d1Databases:['PROVENANCE_DB'],bindings:{PREVIEW_ISOLATED:'true',PROVENANCE_TEST_ENABLED:'true',PROVENANCE_SIGNING_KEY_JWK:JSON.stringify(priv),PROVENANCE_PUBLIC_KEYS_JSON:JSON.stringify([pub])}});
const db=await mf.getD1Database('PROVENANCE_DB');
for(const stmt of (await read('../cloudflare/provenance/schema.sql')).toString().replace(/^--.*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean))await db.prepare(stmt).run();
const page='<!doctype html><html lang="pt-PT"><meta charset="utf-8"><section id="issuer" hidden></section><section id="verifier" hidden></section><div id="result">pending</div><script type=module src="/harness.mjs"></script>';
const harness=`
import {mountIssuer,mountVerifier} from '/provenance-client.mjs';
const a=document.querySelector('#issuer'),b=document.querySelector('#verifier');
const result=document.querySelector('#result');
const until=async (check)=>{for(let i=0;i<200;i++){if(check())return;await new Promise(r=>setTimeout(r,25));}throw Error('timed out '+document.body.textContent)};
try{
 const issue=await mountIssuer(a);if(!issue||!a.hidden)throw Error('issuer initially not gated');
 const wav=new File([new Uint8Array(${JSON.stringify([...fixture])})],'fixture.wav',{type:'audio/wav'});
 issue.offer(wav,{valid:()=>true,trackTitle:'Áudio sintético de ensaio',trackIsrc:'QT9BX2600000'});
 if(a.hidden)throw Error('issuer not available after export');
 a.querySelector('button').click();
 await until(()=>a.querySelector('[role=status]')?.textContent.includes('assinado e verificado'));
 await mountVerifier(b);
 const dt=new DataTransfer();dt.items.add(wav);
 b.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));
 await until(()=>b.querySelector('[role=status]')?.textContent.includes('Corresponde ao ficheiro registado'));
 const dt2=new DataTransfer();dt2.items.add(new File([new Uint8Array([0,1])],'changed.wav',{type:'audio/wav'}));
 b.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt2}));
 await until(()=>b.querySelector('[role=status]')?.textContent.includes('Nenhum registo'));
 issue.clear();if(!a.hidden)throw Error('not reset');
 result.textContent='BROWSER PASS';
}catch(e){result.textContent='BROWSER FAIL '+e.message;}
`;
let received=[];
const moduleSrc=await read('../cloudflare/studio-media/client/provenance-client.mjs');
let verifyPath;
const server=http.createServer(async(req,res)=>{
 const path=req.url,send=(status,type,body)=>{res.writeHead(status,{'Content-Type':type});res.end(body)};
 if(path==='/')return send(200,'text/html',page);
 if(path==='/harness.mjs')return send(200,'text/javascript',harness);
 if(path==='/provenance-client.mjs')return send(200,'text/javascript',moduleSrc);
 if(path.startsWith('/api/provenance/')||path.startsWith('/.well-known/')||path.startsWith('/verify/')){
  try{
   const bufs=[];for await(const chunk of req)bufs.push(chunk);
   const body=Buffer.concat(bufs);
   if(body.length) received.push({path,payload:JSON.parse(body.toString())});
   const incomingOrigin='http://127.0.0.1:'+server.address().port;
   const headers=new Headers({'X-Local-Test-Owner':'fixture-only'});
   if(req.headers.origin)headers.set('Origin',req.headers.origin);
   if(req.headers['content-type'])headers.set('Content-Type',req.headers['content-type']);
   const r=await mf.dispatchFetch(incomingOrigin+path,{method:req.method,headers,body:body.length?body:undefined});
   if(path==='/api/provenance/seals'&&r.ok)verifyPath='/verify/'+(await r.clone().json()).id;
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));return;
  }catch(e){return send(500,'text/plain',e.message);}
 }
 return send(404,'text/plain','not found');
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const proc=spawn(process.env.CHROMIUM || 'chromium',['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--window-size=1024,1100','--remote-debugging-port=39291','--user-data-dir=/tmp/b6l-seal-chromium-live-cdp',`http://127.0.0.1:${server.address().port}/`],{stdio:['ignore','ignore','ignore']});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let tabs,ws,body;
try{
 for(let i=0;i<80;i++){
  try{tabs=await fetch('http://127.0.0.1:39291/json/list').then(r=>r.json());if(tabs.find(t=>t.type==='page'))break;}catch{}
  await delay(80);
 }
 assert.ok(tabs?.find(t=>t.type==='page'), 'CDP browser not available');
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
 let id=0;
 const evalJS=expression=>new Promise(resolve=>{
  const num=++id;
  const fn=e=>{const m=JSON.parse(e.data);if(m.id!==num)return;ws.removeEventListener('message',fn);resolve(m.result?.result?.value);};
  ws.addEventListener('message',fn);
  ws.send(JSON.stringify({id:num,method:'Runtime.evaluate',params:{expression,returnByValue:true}}));
 });
 for(let i=0;i<80;i++){
   body=await evalJS("document.querySelector('#result')?.textContent");
   if(body?.startsWith('BROWSER '))break;
   await delay(80);
 }
 assert.equal(body,'BROWSER PASS');
 assert.ok(verifyPath);
 const html=await fetch('http://127.0.0.1:'+server.address().port+verifyPath).then(r=>r.text());
 assert.match(html,/Válida no ambiente de teste/);
 assert.match(html,/Não atestado/);
 if(process.env.PROVENANCE_SCREENSHOT){
  const cmd=(method,params)=>new Promise(resolve=>{
   const num=++id;
   const fn=e=>{const m=JSON.parse(e.data);if(m.id!==num)return;ws.removeEventListener('message',fn);resolve(m.result);};
   ws.addEventListener('message',fn);ws.send(JSON.stringify({id:num,method,params}));
  });
  await cmd('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+verifyPath});
  for(let n=0;n<40;n++){if(await evalJS("document.body.innerText.includes('Válida no ambiente de teste')"))break;await delay(60);}
  const snap=await cmd('Page.captureScreenshot',{format:'png'});
  await fs.writeFile(process.env.PROVENANCE_SCREENSHOT,Buffer.from(snap.data,'base64'));
 }

}finally{ws?.close();proc.kill();server.close();await mf.dispose();}
assert.equal(received.length,3);
assert.deepEqual(received[0],{path:'/api/provenance/seals',payload:{hash_sha256:hash,title:'Áudio sintético de ensaio',isrc:'QT9BX2600000'}});
assert.deepEqual(Object.keys(received[1].payload),['hash_sha256']);
assert.deepEqual(Object.keys(received[2].payload),['hash_sha256']);
console.log('PASS Chromium: hidden before eligible file; issue; drag/drop equal and changed files; invalidate; only hashes + approved metadata sent.');
