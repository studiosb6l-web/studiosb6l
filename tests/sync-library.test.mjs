import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { makeManifest } from '../scripts/sync-catalog-export.mjs';
import { previewPath, allowedPreview, readFilters, filtersLink, filterCatalog, readPlaylist, playlistLink, readPublicManifest } from '../assets/sync-model.mjs';

const id='abcdefghijklmnopqrstuv', other='1234567890123456789012';
const source={
 id,title:'TEST ONLY',genre:'orchestral',mood:'tense',voice:'vocal',bpm:92,duration:14,
 publicListingApproved:true,previewApproved:true,previewPath:previewPath(id),analyticsVerified:true,provenanceReviewed:true
};
const read=records=>readPublicManifest(makeManifest(records));
test('production allowlist is empty and no preview media or synthetic seed is included',()=>{
 const app=readFileSync(new URL('../assets/sync-ui.mjs',import.meta.url),'utf8');
 const file=readFileSync(new URL('../assets/sync-catalog.json',import.meta.url),'utf8');
 assert.equal(JSON.parse(file).schemaVersion,1);
 assert.ok(Array.isArray(JSON.parse(file).tracks));
 assert.deepEqual(readPublicManifest(JSON.parse(file)),[]);
 assert.doesNotMatch(app,/fixtur|Proof Tone|\.wav|download\s*[:=]/i);
 assert.equal(existsSync(new URL('../sync-previews',import.meta.url)),false);
});
test('reviewed exports reject unknown, malformed or duplicate previews; allow only exact native MP3 route',()=>{
 for(const bad of ['https://else.invalid/a.mp3','//else.invalid/a.mp3','/sync-previews/'+id+'.wav',
  '/sync-previews/'+id+'.mp3?token=abcdef','/sync-previews/'+id+'.mp3#t=18','/sync-previews/%2f'+id+'.mp3',
  '/sync-previews/../'+id+'.mp3',previewPath(other),'data:audio/mpeg;base64,a']) {
  assert.equal(allowedPreview(id,bad),false);
  assert.throws(()=>makeManifest([{...source,previewPath:bad}]));
 }
 assert.throws(()=>makeManifest([source,source]));
 for(const fields of [{previewApproved:1},{publicListingApproved:false},{synthetic:true}]) {
  assert.deepEqual(read([{...source,...fields}]),[]);
 }
 for (const fields of [{title:'<img src=x>'},{analyticsVerified:false},{provenanceReviewed:false},
   {bpm:'92'},{duration:0},{genre:'unsupported'}]) {
  assert.throws(()=>makeManifest([{...source,...fields}]));
 }
 const row=makeManifest([source]).tracks[0];
 assert.deepEqual(readPublicManifest({schemaVersion:2,tracks:[row]}),[]);
 assert.deepEqual(readPublicManifest({schemaVersion:1,tracks:[row,row]}),[]);
 assert.deepEqual(readPublicManifest({schemaVersion:1,tracks:[{...row,preview:previewPath(other)}]}),[]);
});
const flags={oneStopVerified:true,masterVerified:true,publicMasterHolderApproved:true,masterHolder:'TEST',publishingVerified:true,
 publicPublishingCreditApproved:true,publisher:'TEST',author:'TEST',ipi:'01234567890',ipiVerified:true,publicIpiApproved:true,
 isrc:'AA1112600001',isrcVerified:true,publicIsrcApproved:true};
test('master and publishing verified separately; rights evidence and personal data never emitted',()=>{
 const verified=read([{...source,privateStorage:'secret',rights:{...flags,document:'private',token:'abc'}}])[0];
 assert.deepEqual(Object.keys(verified).sort(),
  ['id','title','voice','genre','mood','bpm','duration','preview','oneStop','masterHolder','publisher','author','ipi','isrc'].sort());
 assert.equal(verified.oneStop,true);
 for(const patch of [{masterVerified:false},{publishingVerified:false},{oneStopVerified:false},{publisher:'',author:''}])
  assert.equal(read([{...source,rights:{...flags,...patch}}])[0].oneStop,false);
 const restricted=read([{...source,rights:{...flags,publicIpiApproved:false,isrc:'malformed'}}])[0];
 assert.equal('ipi' in restricted,false);assert.equal('isrc' in restricted,false);
});
test('filter state canonicalizes language, range and rights controls; playlists only round-trip opaque known IDs',()=>{
 const t=read([{...source,rights:flags}])[0];
 const f=readFilters('lang=es&genre=orchestral&mood=tense&voice=vocal&bpmMin=80&bpmMax=105&durationMin=12&durationMax=14&oneStop=1');
 assert.deepEqual(readFilters(filtersLink(f).split('?')[1]),f);
 assert.deepEqual(filterCatalog([t],f).map(x=>x.id),[id]);
 for(const x of [{bpmMin:93},{bpmMax:91},{durationMin:15},{durationMax:13},
  {voice:'instrumental'},{genre:'samba'},{mood:'epic'}]) {
  assert.deepEqual(filterCatalog([t],{...f,...x}),[]);
 }
 assert.deepEqual(filterCatalog(read([source]),f),[]);
 assert.equal(playlistLink([other,id,source.title,id,'/master.wav'],[t],'en'),'/playlist/?lang=en&tracks='+id);
 const bad=readPlaylist('lang=es&tracks='+id+','+other+'&secret=private-token',[t]);
 assert.deepEqual(bad,{lang:'es',ids:[id]});
 assert.deepEqual(readPlaylist('tracks='+id+'&tracks='+id,[t]).ids,[]);
 assert.deepEqual(readPlaylist('tracks='+('X'.repeat(800)),[t]).ids,[]);
});
