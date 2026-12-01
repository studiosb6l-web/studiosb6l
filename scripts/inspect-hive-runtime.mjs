// Read-only production metadata inspection. Never emit bindings' values or user rows.
const account='8ada1c4a636906c35b369d4d682f6d4e',database='f53175d9-50a7-4b6a-a868-1b10c997efc8',worker='studiosb6l-artists-api';
const token=process.env.CLOUDFLARE_API_TOKEN;
if(!token)throw Error('Cloudflare access token unavailable');
async function api(path,body){
 const r=await fetch('https://api.cloudflare.com/client/v4/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(15000)});
 const d=await r.json().catch(()=>null);if(!r.ok||d?.success===false||d?.errors?.length)throw Error('Cloudflare metadata inspection failed: HTTP '+r.status);return d;
}
const settings=(await api('accounts/'+account+'/workers/scripts/'+worker+'/settings')).result;
if(!Array.isArray(settings?.bindings))throw Error('Runtime binding metadata unavailable');
const bindings=settings.bindings,plain=name=>bindings.find(b=>b.name===name&&b.type==='plain_text')?.text;
const flags=Object.fromEntries(['STOP_SERVICE','INTERESTS_ENABLED','INTEREST_NEWS_ENABLED','PROFESSIONAL_OPPORTUNITIES_ENABLED','HIVE_PRIVATE_OPPORTUNITIES','INTELLIGENCE_MEMORY_ENABLED'].map(name=>[name,plain(name)==='true'?'enabled':plain(name)==='false'?'disabled':'unset']));
let registryStatus='unset',authorizedSources=0;
try{const registry=JSON.parse(plain('PROFESSIONAL_SOURCE_REGISTRY'));if(registry&&typeof registry==='object'&&!Array.isArray(registry)){registryStatus='configured';authorizedSources=Object.values(registry).filter(s=>s?.authorized===true).length;}}catch{if(plain('PROFESSIONAL_SOURCE_REGISTRY')!==undefined)registryStatus='invalid';}
const now=new Date(),day=now.toISOString().slice(0,10);
const query='query Usage($accountTag: string, $start: string, $end: string, $day: Date!) { viewer { accounts(filter: {accountTag: $accountTag}) { workersInvocationsAdaptive(limit: 1, filter: {datetime_geq: $start, datetime_leq: $end}) { sum { requests } } d1AnalyticsAdaptiveGroups(limit: 1, filter: {date_geq: $day, date_leq: $day}) { sum { rowsRead rowsWritten } } } } }';
const usageResponse=await api('graphql',{query,variables:{accountTag:account,start:day+'T00:00:00Z',end:now.toISOString(),day}});
const a=usageResponse.data?.viewer?.accounts;if(!Array.isArray(a)||a.length!==1)throw Error('Fresh account-wide quotas unavailable');
function total(rows,key){if(!Array.isArray(rows))throw Error('Quota dataset unavailable');return rows.reduce((sum,r)=>{if(!Number.isSafeInteger(r.sum?.[key])||r.sum[key]<0)throw Error('Invalid quota measurement');return sum+r.sum[key];},0);}
const usage={requests:total(a[0].workersInvocationsAdaptive,'requests'),rowsRead:total(a[0].d1AnalyticsAdaptiveGroups,'rowsRead'),rowsWritten:total(a[0].d1AnalyticsAdaptiveGroups,'rowsWritten')};
const headroom=usage.requests+1000<=70000&&usage.rowsRead+1000<=3500000&&usage.rowsWritten+1000<=70000;
const report={checkedAt:now.toISOString(),scope:'Read-only live configuration and bounded schema/quota metadata; not proof of completed deliveries',flags,sourceRegistry:{status:registryStatus,authorizedSources},usage,inspectionHeadroomAvailable:headroom,pushCredentialPresent:bindings.some(b=>/VAPID.*PRIVATE/i.test(b.name)),tables:null};
if(headroom){
 const sql=async query=>(await api('accounts/'+account+'/d1/database/'+database+'/query',{sql:query})).result?.[0]?.results;
 const expected=['hive_operational_control','hive_quota_windows','hive_intelligence_outcomes','hive_verified_opportunities','hive_notification_preferences','verified_professional_opportunities','account_interest_preferences','account_interest_learning'];
 const tables=await sql("SELECT name FROM sqlite_master WHERE type='table' AND name IN ("+expected.map(n=>"'"+n+"'").join(',')+") LIMIT 20");
 if(!Array.isArray(tables))throw Error('Schema metadata unavailable');const names=new Set(tables.map(t=>t.name));report.tables=Object.fromEntries(expected.map(n=>[n,names.has(n)]));
 if(names.has('hive_operational_control'))report.hiveControlStopped=(await sql('SELECT stopped FROM hive_operational_control WHERE id=1 LIMIT 1'))?.[0]?.stopped!==0;
 if(names.has('hive_quota_windows')){const windows=await sql('SELECT verified,stopped,observed_at,expires_at FROM hive_quota_windows LIMIT 101');if(!Array.isArray(windows))throw Error('Quota metadata unavailable');report.quotaWindows={inspected:Math.min(100,windows.length),truncated:windows.length>100,freshEnabled:windows.slice(0,100).filter(w=>w.verified===1&&w.stopped===0&&w.observed_at<=now.getTime()&&w.observed_at>=now.getTime()-300000&&w.expires_at>now.getTime()).length};}
}
console.log(JSON.stringify(report));
