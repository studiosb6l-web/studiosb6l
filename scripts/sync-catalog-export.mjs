import {readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {allowedPreview,previewPath,previewId,GENRES,MOODS,VOICES} from '../assets/sync-model.mjs';
const ISRC=/^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$/;
const IPI=/^[0-9]{11}$/;
const plain=(v,n=120)=>typeof v==='string'&&v.trim()&&v.length<=n&&!/[\x00-\x1f\x7f<>]/.test(v)?v.trim():'';
function cleanRights(input) {
  if (!input) return {oneStop:false};
  const verifiedMaster=input.masterVerified===true;
  const verifiedPublishing=input.publishingVerified===true;
  const master=verifiedMaster&&input.publicMasterHolderApproved===true?plain(input.masterHolder):'';
  const publisher=verifiedPublishing&&input.publicPublishingCreditApproved===true?plain(input.publisher):'';
  const author=verifiedPublishing&&input.publicPublishingCreditApproved===true?plain(input.author):'';
  const out={oneStop:input.oneStopVerified===true&&!!master&&!!(publisher||author)};
  if(master) out.masterHolder=master;
  if(publisher) out.publisher=publisher;
  if(author) out.author=author;
  if(verifiedPublishing&&author&&input.ipiVerified===true&&input.publicIpiApproved===true&&typeof input.ipi==='string'&&IPI.test(input.ipi)) out.ipi=input.ipi;
  if(verifiedMaster&&master&&input.isrcVerified===true&&input.publicIsrcApproved===true&&typeof input.isrc==='string'&&ISRC.test(input.isrc)) out.isrc=input.isrc;
  return out;
}
/* These raw records belong in the private review store, never in the browser or repository. */
export function makeManifest(records) {
 const out=[];
 if(!Array.isArray(records)||records.length>5000)throw new Error('Expected private review record array (limit 5000)');
 const candidates=records.filter(r=>r?.publicListingApproved===true&&r?.previewApproved===true&&r?.synthetic!==true);
 const ids=new Set();
 for(const entry of candidates) {
   const id=previewId(entry.id), title=plain(entry.title);
   if(!id||ids.has(id)||!title||!allowedPreview(id,entry.previewPath)||
      !GENRES.includes(entry.genre)||!MOODS.includes(entry.mood)||!VOICES.includes(entry.voice)||
      !Number.isSafeInteger(entry.bpm)||entry.bpm<1||entry.bpm>400||!Number.isSafeInteger(entry.duration)||entry.duration<1||entry.duration>3600)
      throw new Error('Invalid or duplicate approved record; no output written');
   if(entry.analyticsVerified!==true||entry.provenanceReviewed!==true)
      throw new Error('Technical/provenance checks missing on an approved record; no output written');
   const {genre,mood,voice,bpm,duration}=entry;
   out.push({id,title,genre,mood,voice,bpm,duration,preview:previewPath(id),approved:true,...cleanRights(entry.rights)});
   ids.add(id);
 }
 return {schemaVersion:1,tracks:out};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
 const [input,output]=process.argv.slice(2);
 if(!input||!output||resolve(input)===resolve(output))throw new Error('Usage: node scripts/sync-catalog-export.mjs PRIVATE_INPUT OUT.json');
 const manifest=makeManifest(JSON.parse(await readFile(input,'utf8')));
 await writeFile(output,JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
 console.log(manifest.tracks.length+' public entries exported; inspect the file before committing it.');
}
