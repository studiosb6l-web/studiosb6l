import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {verifyCloudflareAccess} from './cloudflare-api-access.mjs';

const migration=fs.readFileSync(new URL('../cloudflare/migrations/012_interest_preferences.sql',import.meta.url),'utf8');
const normalize=sql=>sql.replace(/--[^\n]*/g,'').replace(/IF\s+NOT\s+EXISTS/gi,'').replace(/[\s;"`\[\]]/g,'').toLowerCase();
const expected=[...migration.matchAll(/CREATE TABLE IF NOT EXISTS (\w+)\s*\([\s\S]*?\);/g)].map(m=>({name:m[1],sql:m[0]}));

// Only additive creation of absent, reviewed tables is permitted. Existing
// schemas, triggers and indexes must be understood before activation.
export function validateInterestSchema(rows){
 if(!Array.isArray(rows)||expected.length!==3)throw Error('Interest schema evidence unavailable');
 const allowed=new Set(expected.map(t=>t.name));
 const existing=new Map();
 for(const row of rows){
  if(!allowed.has(row.tbl_name))continue;
  if(row.type==='index'&&row.name.startsWith('sqlite_autoindex_')&&row.sql===null)continue;
  const table=expected.find(t=>t.name===row.name);
  if(row.type!=='table'||!table||existing.has(row.name)||typeof row.sql!=='string'||normalize(row.sql)!==normalize(table.sql))throw Error('Unknown interest schema; activation stopped');
  existing.set(row.name,true);
 }
 return expected.filter(t=>!existing.has(t.name)).map(t=>t.name);
}

export async function interestsSchemaRollout({apply=false,env=process.env,transport=fetch}={}){
 const target=await verifyCloudflareAccess(env,transport);
 const endpoint='https://api.cloudflare.com/client/v4/accounts/'+target.account+'/d1/database/'+target.database+'/query';
 async function query(sql){
  const r=await transport(endpoint,{method:'POST',headers:{Authorization:'Bearer '+env.CLOUDFLARE_API_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({sql}),redirect:'error',signal:AbortSignal.timeout(20000)});
  const d=await r.json();
  if(!r.ok||d.success!==true||!Array.isArray(d.result)||d.result.some(x=>x.success!==true))throw Error('Interest schema query failed');
  return d.result.flatMap(x=>x.results||[]);
 }
 const read=()=>query("SELECT name,type,tbl_name,sql FROM sqlite_master WHERE tbl_name IN ('account_interest_preferences','account_interest_learning','interest_write_budget')");
 const missing=validateInterestSchema(await read());
 if(apply){
  // The shared deployment workflow must first record fresh quota headroom,
  // prior Worker versions and a database recovery bookmark.
  const evidence=JSON.parse(fs.readFileSync('.wrangler/professional-profiles/rollback.json','utf8'));
  const recovery=JSON.parse(fs.readFileSync('.wrangler/professional-profiles/database-recovery.json','utf8'));
  const age=Date.now()-Date.parse(evidence.usage?.checkedAt);
  if(evidence.sourceCommit!==env.GITHUB_SHA||!env.GITHUB_SHA||!Number.isFinite(age)||age<0||age>10*60*1000||evidence.previous?.database!==target.database||!recovery||!Object.keys(recovery).length)throw Error('Fresh quota and recovery evidence required');
  const u=evidence.usage;
  if(![u.requests,u.rowsRead,u.rowsWritten,u.databaseBytes].every(Number.isSafeInteger)||u.requests+1000>70000||u.rowsRead+100000>3500000||u.rowsWritten+50000>70000||u.databaseBytes+16*1024*1024>350*1024*1024)throw Error('Interest migration exceeds reviewed quota margin');
  if(missing.length)await query(migration);
  if(validateInterestSchema(await read()).length)throw Error('Interest schema incomplete');
 }
 console.log(JSON.stringify({interestSchemaVerified:true,missingTables:missing,applied:apply,scope:'Private preferences only; no scheduled delivery, email, push or payment enabled'}));
 return missing;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await interestsSchemaRollout({apply:process.argv.includes('--apply')});
