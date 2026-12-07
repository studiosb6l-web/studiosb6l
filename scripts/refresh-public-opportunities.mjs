import {readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {normalizeJobtech} from './normalize-jobtech-opportunities.mjs';
import {validateFeed} from './validate-music-opportunities.mjs';

const JOBTECH='Arbetsförmedlingen JobSearch';
const LIMIT=40;
const MAX_BODY=1_000_000;
const DATE_WINDOW=90*86400000;
export const JOBTECH_URL='https://jobsearch.api.jobtechdev.se/search?q=musiker&limit=40';

function assertSnapshot(payload){
 const n=payload?.total?.value;
 if(!Number.isSafeInteger(n)||n<0||!Array.isArray(payload?.hits)||payload.hits.length!==Math.min(n,LIMIT)) throw Error('Incomplete or unexpected JobSearch response');
 if(payload.hits.some(row=>typeof row?.id!=='string'||typeof row.removed!=='boolean'||typeof row.headline!=='string')) throw Error('Unexpected JobSearch record shape');
 return n<=LIMIT;
}

export function refreshPublicFeed({feed,sources,jobtech,editorial=[],now=Date.now()}){
 if(!Number.isSafeInteger(now)||!Array.isArray(feed?.items)||!Array.isArray(sources)||!Array.isArray(editorial))throw Error('Invalid inputs');
 let items=feed.items.filter(x=>Date.parse(x?.expiresAt)>now);
 if(jobtech!==undefined){
  const approval=sources.find(x=>x.name===JOBTECH&&x.authorized===true&&x.license==='CC0'&&x.apiOrigin==='https://jobsearch.api.jobtechdev.se');
  if(!approval)throw Error('JobSearch not approved');
  const complete=assertSnapshot(jobtech);
  const old=new Map(items.filter(x=>x.source===JOBTECH).map(x=>[x.id,x]));
  for(const row of jobtech.hits) if(row.removed===true) old.delete('jobtech-'+row.id);
  const rows=normalizeJobtech(jobtech,now).items;
  const fresh=new Map(rows.map(row=>{
   const previous=old.get(row.id);
   if(previous?.role)row.role=previous.role;
   if(previous&&Object.entries(row).every(([k,v])=>k==='verifiedAt'||JSON.stringify(v)===JSON.stringify(previous[k])))return [row.id,previous];
   return [row.id,row];
  }));
  items=items.filter(x=>x.source!==JOBTECH).concat([...fresh.values()],complete?[]:[...old.values()].filter(x=>!fresh.has(x.id)));
 }
 const byId=new Map(items.map(x=>[x.id,x]));
 const approvedLinkIds=new Set(feed.items.filter(r=>!r.sourceUrl&&r.sourceOrigin).map(r=>r.id));
 for(const row of editorial){
  if(!row||!/^official-[a-z0-9-]{5,100}$/.test(row.id)||row.url!=='/oportunidades/ver/?id='+row.id||
   row.verificationMethod!=='editorial_primary_source'||row.source===JOBTECH||
   !/^[A-Z]{2}$/.test(row.countryCode)||!row.city||!row.role||!row.description||
   Date.parse(row.expiresAt)>now+DATE_WINDOW || !(Date.parse(row.verifiedAt)<=now&&Date.parse(row.verifiedAt)>=now-86400000))
   throw Error('Invalid editorial entry');
  if(!byId.has(row.id))byId.set(row.id,row);
 }
 const oldById=new Map(feed.items.map(x=>[x.id,x]));
 const writable=feed.protectedLinks===true?feed.items.filter(r=>approvedLinkIds.has(r.id)&&byId.has(r.id)&&Date.parse(r.expiresAt)>now):[...byId.values()];
 const ordered=writable.sort((a,b)=>a.id.localeCompare(b.id,'en'));
 const oldOrdered=[...oldById.values()].sort((a,b)=>a.id.localeCompare(b.id,'en'));
 const changed=JSON.stringify(ordered)!==JSON.stringify(oldOrdered)||ordered.length!==feed.items.length;
 const next=changed?{...feed,enabled:ordered.length>0,updatedAt:new Date(now).toISOString(),collection:'verified_mixed_snapshot',items:ordered}:feed;
 validateFeed(next,sources,now);
 return {feed:next,changed,added:next.items.filter(x=>!oldById.has(x.id)).length,removed:feed.items.filter(x=>!byId.has(x.id)).length};
}

export async function fetchJobtech(fetchImpl=fetch){
 const res=await fetchImpl(JOBTECH_URL,{headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!res.ok||!res.headers.get('content-type')?.toLowerCase().startsWith('application/json')||!res.body)throw Error('JobSearch not available: '+res.status);
 let size=0;const chunks=[];for await(const chunk of res.body){size+=chunk.length;if(size>MAX_BODY)throw Error('JobSearch response too large');chunks.push(chunk);}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 // Consume a snapshot collected under the caller's separate single-run quota. No network here.
 const [, , feedPath,sourcesPath,outPath,jobtechPath,editorialPath]=process.argv;
 if(!feedPath||!sourcesPath||!outPath||(!jobtechPath&&!editorialPath))throw Error('Expected feed, sources, output and at least one approved snapshot');
 const read=p=>JSON.parse(readFileSync(p,'utf8'));
 const result=refreshPublicFeed({feed:read(feedPath),sources:read(sourcesPath),jobtech:jobtechPath&&jobtechPath!=='-'?read(jobtechPath):undefined,editorial:editorialPath?read(editorialPath):[]});
 writeFileSync(outPath,JSON.stringify(result.feed,null,2)+'\n');
 console.log(JSON.stringify({changed:result.changed,added:result.added,removed:result.removed,total:result.feed.items.length}));
}
