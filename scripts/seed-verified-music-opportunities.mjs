import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {validateFeed} from './validate-music-opportunities.mjs';
import {normalizeAuthorizedFeed} from '../cloudflare/professional-opportunity-ingestion.mjs';
const normalize=sql=>sql.replace(/--[^\n]*/g,'').replace(/IF\s+NOT\s+EXISTS/gi,'').replace(/[\s;"`\[\]]/g,'').toLowerCase();
const migration=fs.readFileSync(new URL('../cloudflare/migrations/010_verified_professional_opportunities.sql',import.meta.url),'utf8');
export function verifyImportSchema(rows){
 const table=rows?.find(r=>r.type==='table'&&r.name==='verified_professional_opportunities');
 const expected=migration.match(/CREATE TABLE[\s\S]*?;/)?.[0];
 if(!table||normalize(table.sql||'')!==normalize(expected||'')||rows.some(r=>r.type==='trigger'||!['table','index'].includes(r.type)))throw Error('Unknown opportunity schema');
 for(const row of rows.filter(r=>r.type==='index'))if(!row.name.startsWith('sqlite_autoindex_')&&normalize(row.sql||'')!==normalize(migration.match(/CREATE INDEX[\s\S]*?;/)?.[0]||''))throw Error('Unknown opportunity index');
}
export function prepareMusicImport(feed,sources,now=Date.now()){
 validateFeed(feed,sources,now);
 if(!feed.enabled||feed.items.length>20)throw Error('A bounded verified snapshot is required');
 if(feed.items.some(i=>i.source!=='Arbetsförmedlingen JobSearch'||!/^jobtech-\d{1,20}$/.test(i.id)||i.sourceUrl!=='https://arbetsformedlingen.se/platsbanken/annonser/'+i.id.slice(8)||i.countryCode!=='SE'))throw Error('Unexpected source');
 const source={id:'jobtech',authorized:true,allowedOrigins:['https://arbetsformedlingen.se']};
 const records=normalizeAuthorizedFeed(feed.items.map(i=>({id:i.id.slice(8),title:i.title,type:'offer',url:i.sourceUrl,expiresAt:Date.parse(i.expiresAt),country:'SE',languages:i.languages,opportunityTypes:['contratacao','employment'],sectors:['musician'],services:[],public:true,status:'verified'})),source,now);
 if(records.length!==feed.items.length)throw Error('Snapshot normalization failed');
 return records;
}
export async function seedMusic({env=process.env,transport=fetch}={}){
 const evidence=JSON.parse(fs.readFileSync('.wrangler/hive-import/runtime.json','utf8')),recovery=JSON.parse(fs.readFileSync('.wrangler/hive-import/recovery.json','utf8'));
 const now=Date.now(),age=now-Date.parse(evidence.checkedAt),u=evidence.usage;
 if(!Number.isFinite(age)||age<0||age>60000||!recovery||!Object.keys(recovery).length||evidence.inspectionHeadroomAvailable!==true||![u?.requests,u?.rowsRead,u?.rowsWritten].every(Number.isSafeInteger)||u.requests+1000>70000||u.rowsRead+50000>3500000||u.rowsWritten+1000>70000)throw Error('Fresh quota and recovery evidence required');
 const records=prepareMusicImport(JSON.parse(fs.readFileSync('data/music-opportunities.json','utf8')),JSON.parse(fs.readFileSync('data/music-opportunity-sources.json','utf8')),now);
 if(!env.CLOUDFLARE_API_TOKEN)throw Error('Cloudflare access unavailable');
 async function query(sql,params=[]){
  const r=await transport('https://api.cloudflare.com/client/v4/accounts/8ada1c4a636906c35b369d4d682f6d4e/d1/database/f53175d9-50a7-4b6a-a868-1b10c997efc8/query',{method:'POST',headers:{Authorization:'Bearer '+env.CLOUDFLARE_API_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({sql,params}),redirect:'error',signal:AbortSignal.timeout(20000)});
  const d=await r.json();if(!r.ok||d.success!==true||!Array.isArray(d.result)||d.result.some(x=>x.success!==true))throw Error('Opportunity import request failed: HTTP '+r.status);return d.result;
 }
 verifyImportSchema((await query("SELECT type,name,sql FROM sqlite_master WHERE tbl_name='verified_professional_opportunities' LIMIT 20"))[0].results);
 let imported=0;
 for(const row of records){
  // Idempotent source-owned keys; no account or entitlement changes.
  const result=await query('INSERT INTO verified_professional_opportunities(id,data,expires_at) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM verified_professional_opportunities)<5000 OR EXISTS(SELECT 1 FROM verified_professional_opportunities WHERE id=?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,expires_at=excluded.expires_at WHERE data!=excluded.data OR expires_at!=excluded.expires_at',[row.id,JSON.stringify(row),row.expiresAt,row.id]);
  imported+=Number(result[0].meta?.changes||0);
 }
 const ids=records.map(r=>r.id),check=(await query('SELECT COUNT(*) AS count FROM verified_professional_opportunities WHERE id IN ('+ids.map(()=>'?').join(',')+') AND expires_at>?',[...ids,now]))[0].results;
 if(check?.[0]?.count!==records.length)throw Error('Opportunity import verification failed');
 console.log(JSON.stringify({verifiedOpportunitiesAvailable:records.length,changed:imported,scope:'Initial source-verified snapshot in existing professional opportunity store; no notifications, email, billing, schema or scheduling changes'}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await seedMusic();
