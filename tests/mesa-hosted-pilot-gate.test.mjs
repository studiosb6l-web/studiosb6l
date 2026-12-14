import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {mesaHostedGate} from '../cloudflare/stems/hosted-pilot-gate.mjs';

const origin='https://studiosb6l-mesa-ensaio.studiosb6l.workers.dev';
const fixture=randomBytes(32).toString('base64url'),now=1797237000;
const env={MESA_QA_PRIVATE:'true',MESA_QA_INVITE_HASH:createHash('sha256').update(fixture).digest('hex'),
 MESA_QA_SESSION_KEY:randomBytes(32).toString('hex'),MESA_QA_EXPIRES_AT:String(now+300),
 MESA_QA_LIMIT:{limit:async()=>({success:true})}};
const launch=()=>new Response('private');
test('host, flags, expiry and rate limiter alone never reveal a sandbox',async()=>{
 for(const [url,config] of [[origin,env],[origin,{...env,MESA_QA_PRIVATE:'false'}],['https://www.studiosb6l.com',env],[origin,{...env,MESA_QA_EXPIRES_AT:String(now-1)}]]){
  assert.equal((await mesaHostedGate(new Request(url),config,()=>{assert.fail('protected app called')},now)).status,404);
 }
});
test('high-entropy invite is rate-limited and origin-bound; only valid signed cookie reaches app',async()=>{
 const unlock=(body,requestOrigin=origin)=>new Request(origin+'/api/mesa-qa/unlock',{method:'POST',
    headers:{Origin:requestOrigin,'Content-Type':'text/plain','CF-Connecting-IP':'192.0.2.1'},body});
 for(const r of [unlock(fixture,'https://example.test'),unlock(fixture.slice(0,-1)),unlock('X'.repeat(16000))])
  assert.equal((await mesaHostedGate(r,env,launch,now)).status,404);
 let r=await mesaHostedGate(unlock(fixture),env,launch,now);
 assert.equal(r.status,204);assert.match(r.headers.get('Set-Cookie'),/Secure; HttpOnly; SameSite=Strict; Path=\//);
 const cookie=r.headers.get('Set-Cookie').split(';')[0];
 const preview=(cookies)=>new Request(origin+'/api/stems/trial/preview',{headers:{Cookie:cookies}});
 r=await mesaHostedGate(preview(cookie),env,launch,now+1);
 assert.equal(await r.text(),'private');assert.equal(r.headers.get('X-Robots-Tag'),'noindex, nofollow');
 assert.equal((await mesaHostedGate(preview(cookie+'0'),env,launch,now+1)).status,404);
 assert.equal((await mesaHostedGate(preview(cookie),env,launch,now+301)).status,404);
});
test('private robots excludes every agent and never discloses a sitemap or preview', async()=>{
 const robots=await mesaHostedGate(new Request(origin+'/robots.txt'),env,()=>assert.fail('protected app called'),now);
 assert.equal(robots.status,200);
 assert.equal(await robots.text(),'User-agent: *\nDisallow: /\n');
 assert.equal(robots.headers.get('X-Robots-Tag'),'noindex, nofollow');
 for(const path of ['/sitemap.xml','/conta/','/estudio/stems/teste/','/api/stems/trial/preview']){
  const denied=await mesaHostedGate(new Request(origin+path,{headers:{'User-Agent':'Baiduspider'}}),env,()=>assert.fail('protected app called'),now);
  assert.equal(denied.status,404);
  assert.equal(denied.headers.get('X-Robots-Tag'),'noindex, nofollow');
 }
});
