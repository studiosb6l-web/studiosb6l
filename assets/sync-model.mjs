export const LANGS=['pt','en','es'];
export const GENRES=['orchestral','indie-rock','samba','ambient'];
export const MOODS=['epic','intimate','hopeful','tense'];
export const VOICES=['vocal','instrumental'];
const ID=/^[A-Za-z0-9_-]{20,32}$/;
const ISRC=/^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$/;
const IPI=/^[0-9]{11}$/;
const plain=(v,n=120)=>typeof v==='string'&&v.trim()&&v.length<=n&&!/[\x00-\x1f\x7f<>]/.test(v)?v.trim():'';
export const locale=v=>LANGS.includes(v)?v:'pt';
export const previewId=v=>typeof v==='string'&&ID.test(v)?v:null;
export const previewPath=id=>previewId(id)?'/sync-previews/'+id+'.mp3':null;
export const allowedPreview=(id,path)=>!!previewPath(id)&&path===previewPath(id);
function integer(v,min,max) {return Number.isSafeInteger(v)&&v>=min&&v<=max?v:null;}
const rangeKeys={bpmMin:[1,400],bpmMax:[1,400],durationMin:[1,3600],durationMax:[1,3600]};
const one=(source,key)=>{const a=source.getAll(key);return a.length===1?a[0]:null;};
function parseRange(query,key){
  const value=one(query,key);
  return value&&/^\d{1,4}$/.test(value)?integer(Number(value),...rangeKeys[key]):null;
}
export function readFilters(query) {
  const values=(query instanceof URLSearchParams)?query:new URLSearchParams(query);
  const x={lang:locale(one(values,'lang')),
    genre:GENRES.includes(one(values,'genre'))?one(values,'genre'):'',
    mood:MOODS.includes(one(values,'mood'))?one(values,'mood'):'',
    voice:VOICES.includes(one(values,'voice'))?one(values,'voice'):'',
    oneStop:one(values,'oneStop')==='1'};
  for(const key of Object.keys(rangeKeys))x[key]=parseRange(values,key);
  return x;
}
export function filterCatalog(items,filters) {
  if(!Array.isArray(items))return [];
  const {genre,mood,voice,oneStop,bpmMin,bpmMax,durationMin,durationMax}=filters;
  return items.filter(t=>(!genre||t.genre===genre)&&(!mood||t.mood===mood)&&(!voice||t.voice===voice)
    &&(!oneStop||(!t.synthetic&&t.oneStop===true))&&(bpmMin===null||t.bpm>=bpmMin)
    &&(bpmMax===null||t.bpm<=bpmMax)&&(durationMin===null||t.duration>=durationMin)
    &&(durationMax===null||t.duration<=durationMax));
}
export function filtersLink(filters) {
  const p=new URLSearchParams({lang:locale(filters.lang)});
  if(GENRES.includes(filters.genre))p.set('genre',filters.genre);
  if(MOODS.includes(filters.mood))p.set('mood',filters.mood);
  if(VOICES.includes(filters.voice))p.set('voice',filters.voice);
  if(filters.oneStop===true)p.set('oneStop','1');
  for(const k of Object.keys(rangeKeys))if(integer(filters[k],...rangeKeys[k])!==null)p.set(k,filters[k]);
  return '/sync/?'+p;
}
export function playlistIds(values, catalog) {
  if(!Array.isArray(values)||!Array.isArray(catalog))return [];
  const known=new Set(catalog.filter(x=>x&&allowedPreview(x.id,x.preview)).map(x=>x.id));
  const result=[];
  for(const id of values.slice(0,24))
    if(previewId(id)&&known.has(id)&&!result.includes(id))result.push(id);
  return result;
}
export function readPlaylist(query,catalog) {
  const p=(query instanceof URLSearchParams)?query:new URLSearchParams(query);
  const raw=one(p,'tracks')||'';
  return {lang:locale(one(p,'lang')),ids:raw.length>792?[]:playlistIds(raw.split(','),catalog)};
}
export function playlistLink(values,catalog,lang) {
  const query=new URLSearchParams({lang:locale(lang)});
  const ids=playlistIds(values,catalog);
  if(ids.length)query.set('tracks',ids.join(','));
  return '/playlist/?'+query;
}

/** One shared reader for the catalogue entry, library and playlists.
    Unknown versions, duplicate IDs and invalid rows never create playable entries. */
export function readPublicManifest(manifest) {
  if(!manifest||manifest.schemaVersion!==1||!Array.isArray(manifest.tracks)||manifest.tracks.length>5000)return [];
  const counts=new Map();
  for(const entry of manifest.tracks)if(previewId(entry?.id))counts.set(entry.id,(counts.get(entry.id)||0)+1);
  const items=[];
  for(const entry of manifest.tracks) {
    if(!entry||counts.get(entry.id)!==1||entry.synthetic===true||entry.approved!==true||
       !allowedPreview(entry.id,entry.preview))continue;
    const {id, genre, mood, voice, bpm, duration}=entry;
    const title=plain(entry.title);
    if(!title||!GENRES.includes(genre)||!MOODS.includes(mood)||!VOICES.includes(voice)
       ||integer(bpm,1,400)===null||integer(duration,1,3600)===null)continue;
    const master=plain(entry.masterHolder), publisher=plain(entry.publisher), author=plain(entry.author);
    const out={id,title,genre,mood,voice,bpm,duration,preview:previewPath(id),
      oneStop:entry.oneStop===true&&!!master&&!!(publisher||author)};
    if(master)out.masterHolder=master;
    if(publisher)out.publisher=publisher;
    if(author)out.author=author;
    if(author&&typeof entry.ipi==='string'&&IPI.test(entry.ipi))out.ipi=entry.ipi;
    if(master&&typeof entry.isrc==='string'&&ISRC.test(entry.isrc))out.isrc=entry.isrc;
    items.push(out);
  }
  return items;
}
export async function fetchPublicCatalog() {
  const response=await fetch('/assets/sync-catalog.json',{credentials:'omit',cache:'no-cache',redirect:'error',referrerPolicy:'no-referrer'});
  if(!response.ok)throw new Error('Public sync catalogue unavailable');
  return readPublicManifest(await response.json());
}
