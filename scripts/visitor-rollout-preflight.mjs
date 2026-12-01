// Read-only production checks. No credentials, account rows or email addresses are logged.
import fs from 'node:fs';
import {verifyCloudflareAccess} from './cloudflare-api-access.mjs';
const previous=await verifyCloudflareAccess();
const token=process.env.CLOUDFLARE_API_TOKEN;
async function api(path,sql){const r=await fetch('https://api.cloudflare.com/client/v4'+path,{method:sql?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:sql?JSON.stringify({sql}):undefined,redirect:'error',signal:AbortSignal.timeout(20000)});const d=await r.json();if(!r.ok||d.success!==true)throw Error('Production preflight read failed HTTP '+r.status);return d.result;}
const prefix='/accounts/'+previous.account,dbPath=prefix+'/d1/database/'+previous.database;
const query=async sql=>(await api(dbPath+'/query',sql)).flatMap(r=>r.results||[]);
if(previous.productionRegistrationEnabled!==true)throw Error('Existing paid registration changed; publication stopped');
if(!previous.previousVersions.length||previous.previousVersions.reduce((n,v)=>n+v.percentage,0)!==100)throw Error('Prior deployment traffic is not verified');
const schema=await query("SELECT name,type,tbl_name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'");
const normalize=s=>s.replace(/IF NOT EXISTS/ig,'').replace(/\s+/g,'').replace(/;$/,'').toLowerCase();
const schemaStates=[];
for(const [table,file] of [['accounts','002_accounts.sql'],['sessions','001_sessions.sql']]){
 const expected=fs.readFileSync('cloudflare/migrations/'+file,'utf8').match(new RegExp('CREATE TABLE IF NOT EXISTS '+table+' \\([\\s\\S]*?\\);'))?.[0];
 const actual=schema.find(r=>r.name===table&&r.type==='table')?.sql;
 if(!expected||!actual)throw Error('Account schema unavailable: '+table);
 const extended=expected.replace("'student','owner'","'student','visitor','owner'");
 if(normalize(actual)===normalize(expected))schemaStates.push('old');else if(normalize(actual)===normalize(extended))schemaStates.push('visitor');else throw Error('Account schema differs from the tested baseline: '+table);
 const allowed=table==='accounts'?['idx_accounts_role']:['idx_sessions_user_id','idx_sessions_expires_at'];
 if(schema.some(r=>r.tbl_name===table&&r.type!=='table'&&(!allowed.includes(r.name)||r.type!=='index')))throw Error('Unexpected account indexes/triggers; migration stopped');
}
if(new Set(schemaStates).size!==1)throw Error('Mixed schema versions require inspection');
const migrationNeeded=schemaStates[0]==='old';
if(schema.some(r=>r.sql&&/references\s+["`\[]?(accounts|sessions)/i.test(r.sql)&&/on\s+delete\s+(cascade|restrict|set)/i.test(r.sql)))throw Error('Parent-table deletion actions require a separately tested migration');
if((await query('PRAGMA foreign_key_check')).length)throw Error('Existing foreign-key violations; nothing changed');
const counts={};for(const table of ['accounts','sessions'])counts[table]=(await query('SELECT COUNT(*) AS n FROM '+table))[0].n;
if(Object.values(counts).some(n=>!Number.isSafeInteger(n)||n>10000))throw Error('Table size exceeds reviewed migration budget');
const metadata=await api(dbPath);if(!Number.isSafeInteger(metadata.file_size)||metadata.file_size+16*1024*1024>350*1024*1024)throw Error('Insufficient verified database storage margin');
const now=new Date(),day=now.toISOString().slice(0,10);
async function metrics(query,variables,dataset,fields){const r=await fetch('https://api.cloudflare.com/client/v4/graphql',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({query,variables}),redirect:'error',signal:AbortSignal.timeout(20000)});const d=await r.json();const accounts=d.data?.viewer?.accounts;if(!r.ok||d.errors?.length||accounts?.length!==1||!Array.isArray(accounts[0][dataset]))throw Error('Current account-wide usage unavailable');const totals=Object.fromEntries(fields.map(f=>[f,0]));for(const row of accounts[0][dataset])for(const field of fields){const n=row.sum?.[field];if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid quota measurement');totals[field]+=n;}return totals;}
const workers=await metrics('query Usage($accountTag: string, $start: string, $end: string) { viewer { accounts(filter: {accountTag: $accountTag}) { workersInvocationsAdaptive(limit: 1, filter: {datetime_geq: $start, datetime_leq: $end}) { sum { requests } } } } }',{accountTag:previous.account,start:day+'T00:00:00Z',end:now.toISOString()},'workersInvocationsAdaptive',['requests']);
const d1=await metrics('query Usage($accountTag: string!, $day: Date!) { viewer { accounts(filter: {accountTag: $accountTag}) { d1AnalyticsAdaptiveGroups(limit: 1, filter: {date_geq: $day, date_leq: $day}) { sum { rowsRead rowsWritten } } } } }',{accountTag:previous.account,day},'d1AnalyticsAdaptiveGroups',['rowsRead','rowsWritten']);
const reservation=1500+8*(counts.accounts+counts.sessions);
if(workers.requests+1500>70000||d1.rowsRead+reservation>3500000||d1.rowsWritten+reservation>70000)throw Error('Migration does not fit verified free quota margin');
fs.mkdirSync('.wrangler/visitor-rollout',{recursive:true});
fs.writeFileSync('.wrangler/visitor-rollout/recovery.json',JSON.stringify({sourceCommit:process.env.GITHUB_SHA,migrationNeeded,previous,counts,workers,d1,checkedAt:now.toISOString(),reservation},null,2));
if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,'migration_needed='+migrationNeeded+'\n');
console.log(JSON.stringify({preflightPassed:true,migrationNeeded,counts,workers,d1,reservation,scope:'Verified existing database, no changes yet'}));
