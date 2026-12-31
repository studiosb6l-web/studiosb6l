// Fail closed unless the deployed Worker exactly matches the parent build.
// Never print settings, source, credentials, or account data.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {verifyCloudflareAccess} from './cloudflare-api-access.mjs';
const token=process.env.CLOUDFLARE_API_TOKEN;
const prior=await verifyCloudflareAccess();
if(prior.previousVersions.length!==1||prior.previousVersions[0].percentage!==100)throw Error('A single active Worker version is required');
const base='https://api.cloudflare.com/client/v4/accounts/'+prior.account+'/workers/scripts/'+prior.worker;
async function get(path){
 const r=await fetch(base+path,{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('Cloudflare read failed: HTTP '+r.status);return r;
}
const settings=(await (await get('/settings')).json()).result;
const expected={LOGIN_ENABLED:'true',STEMS_ENABLED:'true',STEMS_MODE:'browser',STEMS_OWNER_ONLY:'false',RAIO_X_INTERMEDIATE_ENABLED:'true',SOM2030_PRIVATE_PILOT:'owner',OWNER_DEVICE_ACCESS:'true'};
for(const [name,value] of Object.entries(expected)){
 const binding=settings.bindings?.find(b=>b.name===name&&b.type==='plain_text');
 if(binding?.text!==value)throw Error('Existing configuration differs; deployment stopped');
}
// Account-wide free-tier headroom must remain at least 30%.
const now=new Date(),day=now.toISOString().slice(0,10);
const query='query Usage($accountTag: string, $start: string, $end: string, $day: Date!) { viewer { accounts(filter: {accountTag: $accountTag}) { workersInvocationsAdaptive(limit: 1, filter: {datetime_geq: $start, datetime_leq: $end}) { sum { requests } } d1AnalyticsAdaptiveGroups(limit: 1, filter: {date_geq: $day, date_leq: $day}) { sum { rowsRead rowsWritten } } } } }';
const usageResponse=await fetch('https://api.cloudflare.com/client/v4/graphql',{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({query,variables:{accountTag:prior.account,start:day+'T00:00:00Z',end:now.toISOString(),day}})});
const usageData=await usageResponse.json(),accounts=usageData.data?.viewer?.accounts;
if(!usageResponse.ok||usageData.errors?.length||accounts?.length!==1)throw Error('Free-tier usage unavailable; deployment stopped');
function total(rows,key){if(!Array.isArray(rows))throw Error('Usage unavailable');return rows.reduce((n,row)=>{const v=row.sum?.[key];if(!Number.isSafeInteger(v)||v<0)throw Error('Invalid usage');return n+v;},0);}
const usage={requests:total(accounts[0].workersInvocationsAdaptive,'requests'),rowsRead:total(accounts[0].d1AnalyticsAdaptiveGroups,'rowsRead'),rowsWritten:total(accounts[0].d1AnalyticsAdaptiveGroups,'rowsWritten')};
if(usage.requests+1000>70000||usage.rowsRead+1000>3500000||usage.rowsWritten+1000>70000)throw Error('Insufficient free-tier margin; deployment stopped');
const response=await get('/content/v2');
const contentType=response.headers.get('content-type')||'';
let candidates=[];
if(contentType.includes('multipart/')){
 const form=await response.formData();
 for(const [,value] of form.entries())if(typeof value!=='string'&&/\.(?:m?js)$/.test(value.name))candidates.push(await value.text());
}else if(/(?:javascript|text\/plain|octet-stream)/i.test(contentType)){
 candidates=[await response.text()];
}else throw Error('Unsupported Worker content format; deployment stopped');
const normal=s=>s.replace(/\r\n/g,'\n').replace(/\n\/\/# sourceMappingURL=[^\n]*\n?$/,'\n').trimEnd();
const hash=s=>createHash('sha256').update(normal(s)).digest('hex');
const baseline=readFileSync(process.env.BASELINE_BUNDLE,'utf8');
if(!candidates.some(s=>hash(s)===hash(baseline)))throw Error('Active Worker differs from parent build; no deployment permitted');
const file='.wrangler/account-language-guard.json';
if(existsSync(file)){
 const old=JSON.parse(readFileSync(file,'utf8'));
 if(JSON.stringify(old.versions)!==JSON.stringify(prior.previousVersions))throw Error('Active Worker changed during validation');
}else{
 mkdirSync('.wrangler',{recursive:true});
 writeFileSync(file,JSON.stringify({versions:prior.previousVersions,baselineHash:hash(baseline),usage,checkedAt:new Date().toISOString()},null,2));
}
console.log('Active Worker and existing configuration match the validated baseline.');
