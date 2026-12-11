import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../cloudflare/artists-api-entry.mjs';
import {ownerPortal} from '../cloudflare/owner-portal.mjs';
import {ownerTrafficPanel,parseOwnerTraffic,readOwnerTraffic} from '../cloudflare/owner-traffic.mjs';

const url='https://studiosb6l-artists-api.studiosb6l.workers.dev/administracao/visitas/';
const headers={Authorization:'Bearer '+ 'a'.repeat(43)};
const envFor=(overrides={})=>({OWNER_ADMIN_ENABLED:'true',DB:{prepare:()=>({bind:()=>({first:async()=>({user_id:'fixture',role:'owner',verified:1,mfa_verified:1,disabled:0,expires_at:Date.now()+60_000,...overrides})})})}});
const metricHeaders=['sessions','activeUsers','screenPageViews'].map(name=>({name}));
const row=(id,data)=>({dimensionValues:[{value:id}],metricValues:data.map(value=>({value}))});

test('portal puts the shortcut inside the verified session section',async()=>{
 const html=await ownerPortal().text();
 assert.match(html,/<section id="connected" class="panel" hidden>[\s\S]*?href="\/administracao\/visitas\/">Ver visitas/);
});
test('direct access denies visitors, subscribers, owner without MFA, and untrusted origins',async()=>{
 assert.equal((await worker.fetch(new Request(url),envFor())).status,403);
 assert.equal((await worker.fetch(new Request(url,{headers}),envFor({role:'PRO_BUSINESS'}))).status,403);
 assert.equal((await worker.fetch(new Request(url,{headers}),envFor({mfa_verified:0}))).status,403);
 assert.equal((await worker.fetch(new Request(url,{headers:{...headers,Origin:'https://example.net'}}),envFor())).status,403);
});
test('verified owner can open private page; it never substitutes zero for unavailable data',async()=>{
 const out=await worker.fetch(new Request(url,{headers}),envFor());
 assert.equal(out.status,200);
 assert.equal(out.headers.get('Cache-Control'),'private, no-store');
 assert.match(await out.text(),/Não há números confirmados/);
 assert.equal((await worker.fetch(new Request(url,{headers}),{...envFor(),STOP_SERVICE:'true'})).status,503);
 assert.equal((await worker.fetch(new Request(url,{method:'POST',headers}),envFor())).status,405);
});
test('parses only complete periods, ordering reports by identifier rather than response order',()=>{
 assert.deepEqual(parseOwnerTraffic({metricHeaders,rows:[row('date_range_1',['9','5','11']),row('date_range_0',['19','8','25'])]}),[[19,8,25],[9,5,11]]);
 assert.deepEqual(parseOwnerTraffic({metricHeaders,rows:[row('date_range_1',['0','0','0'])]}),[null,[0,0,0]]);
 assert.deepEqual(parseOwnerTraffic({metricHeaders,rows:[row('date_range_0',['<script>','1','2'])]}),[null,null]);
 assert.deepEqual(parseOwnerTraffic({metricHeaders,metadata:{subjectToThresholding:true},rows:[row('date_range_0',['1','2','3'])]}),[null,null]);
});
test('unconfigured or invalid credentials never fetch or show private errors',async()=>{
 const unexpected=()=>assert.fail('network should not be called');
 assert.deepEqual(await readOwnerTraffic({},unexpected),[null,null]);
 assert.deepEqual(await readOwnerTraffic({OWNER_GA4_SERVICE_ACCOUNT:'not configured'},unexpected),[null,null]);
 assert.doesNotMatch(await (await ownerTrafficPanel({OWNER_GA4_SERVICE_ACCOUNT:'SECRET_STRING'})).text(),/SECRET_STRING/);
});
test('reads only the configured site property via the read-only Google scope',async()=>{
 const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const bytes=Buffer.from(await crypto.subtle.exportKey('pkcs8',pair.privateKey));
 const private_key='-----BEGIN PRIVATE KEY-----\n'+bytes.toString('base64')+'\n-----END PRIVATE KEY-----';
 const calls=[];
 const fixture=async(url,options)=>{
   calls.push(url);
   if(calls.length===1){
     const [a,b,c]=options.body.get('assertion').split('.');
     const claims=JSON.parse(Buffer.from(b,'base64url'));
     assert.equal(claims.aud,'https://oauth2.googleapis.com/token');
     assert.equal(claims.scope,'https://www.googleapis.com/auth/analytics.readonly');
     assert.equal(await crypto.subtle.verify('RSASSA-PKCS1-v1_5',pair.publicKey,Buffer.from(c,'base64url'),Buffer.from(a+'.'+b)),true);
     return Response.json({access_token:'test-token'});
   }
   assert.equal(options.headers.Authorization,'Bearer test-token');
   assert.deepEqual(JSON.parse(options.body).dateRanges,[{startDate:'7daysAgo',endDate:'yesterday'},{startDate:'14daysAgo',endDate:'8daysAgo'}]);
   return Response.json({metricHeaders,rows:[row('date_range_0',['19','8','25'])]});
 };
 assert.deepEqual(await readOwnerTraffic({OWNER_GA4_SERVICE_ACCOUNT:JSON.stringify({client_email:'test@example.invalid',private_key})},fixture),[[19,8,25],null]);
 assert.deepEqual(calls,['https://oauth2.googleapis.com/token','https://analyticsdata.googleapis.com/v1beta/properties/564438158:runReport']);
});
