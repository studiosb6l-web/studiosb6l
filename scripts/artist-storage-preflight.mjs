// Read-only live metadata inspection. No object reads, secrets output, migrations or configuration writes.
import fs from 'node:fs';
const account='8ada1c4a636906c35b369d4d682f6d4e',worker='studiosb6l-artists-api',database='f53175d9-50a7-4b6a-a868-1b10c997efc8';
const tables=['accounts','sessions','professional_profiles','inbox_preferences','inbox_messages','ambassador_invites','ambassador_grants','ambassador_referrals','private_transmissions','paid_subscription_entitlements','paid_subscription_revocations','payhip_admission_payments','account_email_verifications','artist_track_reservations','artist_track_operation_budget'];
export async function inspectArtistStorage(env=process.env,transport=fetch){
 const token=env.CLOUDFLARE_API_TOKEN;
 if(typeof token!=='string'||token.length<20)throw Error('Stored Cloudflare credential unavailable');
 async function request(path,sql){
  const response=await transport('https://api.cloudflare.com/client/v4/accounts/'+account+path,{method:sql?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(15000),...(sql?{body:JSON.stringify({sql})}:{})});
  const data=await response.json().catch(()=>null);
  return response.ok&&data?.success===true?{ok:true,result:data.result}:{ok:false,httpStatus:response.status};
 }
 const settings=await request('/workers/scripts/'+worker+'/settings');
 if(!settings.ok)return {scope:'read-only metadata',workerAccess:settings,ready:false};
 const bindings=settings.result?.bindings||[];
 const db=bindings.find(b=>b.name==='DB'&&b.type==='d1');
 if(db?.id!==database)return {scope:'read-only metadata',databaseBindingMatches:false,ready:false};
 const trackBinding=bindings.find(b=>b.name==='TRACKS'&&b.type==='r2_bucket');
 const flags=Object.fromEntries(['VISITOR_ENABLED','PRIVATE_INBOX_ENABLED','PROFESSIONAL_OPPORTUNITIES_ENABLED','ARTIST_UPLOADS_ENABLED','ARTIST_AUTHENTICATED_UPLOADS_READY','REGISTRATION_ENABLED','PAYHIP_ACTIVATION_VERIFIED','PAID_SUBSCRIPTIONS_VERIFIED','AMBASSADOR_ENABLED','TRANSMISSIONS_ENABLED','BREVO_SENDER_VERIFIED','EMAIL_BUDGET_VERIFIED','STOP_SERVICE'].map(name=>[name,bindings.some(b=>b.name===name&&b.type==='plain_text'&&b.text==='true')]));
 const schema=await request('/d1/database/'+database+'/query',"SELECT name,sql FROM sqlite_master WHERE type='table' AND name IN ('"+tables.join("','")+"') ORDER BY name");
 const schemaRows=schema.ok?schema.result.flatMap(r=>r.results||[]):[];
 // Never request account rows, stored objects, environment values or raw provider errors.
 const inventory=await request('/r2/buckets');
 const candidates=inventory.ok?(inventory.result?.buckets||[]).filter(b=>/b6l/i.test(b.name)&&/track|mp3|music|audio/i.test(b.name)).slice(0,5).map(b=>b.name):[];
 const bucketNames=[...new Set([trackBinding?.bucket_name,...candidates].filter(Boolean))].slice(0,5);
 const buckets=[];
 for(const name of bucketNames){
  if(!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(name))continue;
  const managed=await request('/r2/buckets/'+encodeURIComponent(name)+'/domains/managed');
  const custom=await request('/r2/buckets/'+encodeURIComponent(name)+'/domains/custom');
  const domains=custom.result?.domains;
  const privateVerified=managed.ok&&managed.result?.enabled===false&&custom.ok&&Array.isArray(domains)&&domains.every(d=>d.enabled===false);
  buckets.push({name,boundToTracks:name===trackBinding?.bucket_name,privateVerified,managedAccess:managed.ok,customDomainAccess:custom.ok});
 }
 const trackSchema=schemaRows.find(r=>r.name==='artist_track_reservations')?.sql||null;
 return {scope:'read-only metadata; no changes',checkedAt:new Date().toISOString(),databaseBindingMatches:true,flags,schemaAccess:schema.ok,...(!schema.ok?{schemaHttpStatus:schema.httpStatus}:{}),tablesPresent:schemaRows.map(r=>r.name),trackSchema,r2InventoryAccess:inventory.ok,...(!inventory.ok?{r2HttpStatus:inventory.httpStatus}:{}),tracksBound:!!trackBinding,buckets,ready:false,remaining:['Live quota metrics and recovery evidence','Schema compatibility review','Authenticated R2 acceptance','Controlled publication; no activation performed by this inspection']};
}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],'file:').href){
 try{const evidence=await inspectArtistStorage();fs.mkdirSync('.wrangler/artist-storage-preflight',{recursive:true});fs.writeFileSync('.wrangler/artist-storage-preflight/result.json',JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence,null,2));}
 catch{console.error('Storage metadata inspection failed; no resources changed');process.exitCode=1;}
}
