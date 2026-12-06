const UTF8=new TextEncoder();
const studio='STUDIOS B6L';
const roles=Object.freeze({
 artist:'Artista',lead:'Voz principal / vocalista',choir:'Coro / vozes de apoio',
 musician:'Músico',composer:'Composição',lyrics:'Letra',arranger:'Arranjo',
 producer:'Produção',recording:'Captação',mix:'Mistura',mastering:'Masterização',other:'Outro crédito'
});
export const creditRoles=Object.entries(roles);
const clean=(value,limit=120)=>String(value??'').replace(/[\u0000-\u001f\u007f]+/g,' ').trim().slice(0,limit);
export function normaliseIsrc(value) {
 const code=String(value??'').trim().toUpperCase().replace(/^ISRC[ :]+/,'').replace(/[\s-]/g,'');
 return /^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$/.test(code)?code:'';
}
export function recordingCredits(fields={}) {
 const entries=(Array.isArray(fields.entries)?fields.entries:[]).slice(0,24).flatMap(row=>{
  const name=clean(row.name),instrument=clean(row.instrument),role=Object.hasOwn(roles,row.role)?roles[row.role]:'';
  return name||instrument?[{name,instrument,role}]:[];
 });
 const recordedAt=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(fields.recordedAt??'')?fields.recordedAt:'';
 return {recordedAt,title:clean(fields.title),artist:clean(fields.artist),location:clean(fields.location),notes:clean(fields.notes,1000),isrc:normaliseIsrc(fields.isrc),entries};
}
export function creditText(c) {
 return [
  'Gravado em: '+studio,
  c.recordedAt&&'Data e hora da gravação (UTC): '+c.recordedAt,
  c.title&&'Título: '+c.title,
  c.artist&&'Artista / banda: '+c.artist,
  c.location&&'Local de captação: '+c.location,
  c.isrc&&'ISRC: '+c.isrc,
  ...c.entries.map(({name,instrument,role})=>(role?role+': ':'')+[name,instrument].filter(Boolean).join(' · ')),
  c.notes&&'Notas / outros créditos: '+c.notes,
 ].filter(Boolean).join('\n');
}
function concat(parts) {
 const result=new Uint8Array(parts.reduce((n,x)=>n+x.length,0));
 let offset=0;for(const p of parts){result.set(p,offset);offset+=p.length;}
 return result;
}
function riffChunk(id,body) {
 const h=new Uint8Array(8);
 h.set(UTF8.encode(id));
 new DataView(h.buffer).setUint32(4,body.length,true);
 return concat([h,body,new Uint8Array(body.length%2)]);
}
function listInfo(c) {
 const meta=[['INAM',c.title],['IART',c.artist],['ICRD',c.recordedAt],['ICMT',creditText(c)]];
 return riffChunk('LIST',concat([UTF8.encode('INFO'),...meta.filter(([,v])=>v).map(([id,v])=>riffChunk(id,UTF8.encode(v+'\0')))]));
}
export async function embedWavCredits(blob,c) {
 const head=new Uint8Array(await blob.slice(0,12).arrayBuffer()),view=new DataView(head.buffer);
 if(head.length!==12||String.fromCharCode(...head.subarray(0,4))!=='RIFF'||String.fromCharCode(...head.subarray(8,12))!=='WAVE'||view.getUint32(4,true)!==blob.size-8)
  throw new Error('O WAV não tem o formato esperado para incorporar créditos.');
 const info=listInfo(c),isrc=normaliseIsrc(c.isrc);
 const axml=isrc?riffChunk('axml',UTF8.encode(
  '<?xml version="1.0" encoding="UTF-8"?><ebucore:ebuCoreMain xmlns:ebucore="urn:ebu:metadata-schema:ebuCore_2012" xmlns:dc="http://purl.org/dc/elements/1.1/"><ebucore:coreMetadata><ebucore:identifier formatLabel="ISRC"><dc:identifier>ISRC:'+isrc+'</dc:identifier></ebucore:identifier></ebucore:coreMetadata></ebucore:ebuCoreMain>'
 )):new Uint8Array();
 view.setUint32(4,blob.size-8+info.length+axml.length,true);
 // The original PCM and its data chunk are unchanged; RIFF includes the new padded LIST.
 return new Blob([head,blob.slice(12),info,axml],{type:'audio/wav'});
}
