import {readFileSync} from 'node:fs';
export function validateFeed(feed, approvedSources, now=Date.now()){
 if(!feed||typeof feed.enabled!=='boolean'||!Array.isArray(feed.items)||feed.items.length>100)throw Error('Invalid feed');
 if(!feed.enabled&&feed.items.length)throw Error('Disabled feed must be empty');
 if(feed.enabled&&!feed.items.length)throw Error('Enabled feed must contain verified opportunities');
 const ids=new Set();
 const urls=new Set();
 for(const item of feed.items){
  if(!item||item.verified!==true||!['id','title','country','source','expiresAt'].every(k=>typeof item[k]==='string'&&item[k].trim()))throw Error('Missing verification or provenance');
  const protectedRow=typeof item.sourceOrigin==='string';
  if(feed.protectedLinks===true&&(!protectedRow||Object.hasOwn(item,'sourceUrl')||Object.values(item).some(value=>typeof value==='string'&&value!==item.sourceOrigin&&/https?:\/\/|mailto:/i.test(value))))throw Error('Public feed contains a private destination');
  const url=new URL(protectedRow?item.sourceOrigin:item.sourceUrl);
  if(protectedRow&&item.sourceOrigin!==url.origin)throw Error('Source origin must not contain a path');
  if(url.protocol!=='https:'||url.username||url.password||!approvedSources.some(s=>s.name===item.source&&s.origin===url.origin&&s.authorized===true))throw Error('Source not approved');
  if(!(Date.parse(item.expiresAt)>now)||ids.has(item.id))throw Error('Expired or duplicate opportunity');
  url.hash='';
  if(!protectedRow){if(urls.has(url.href))throw Error('Duplicate opportunity source URL');
   urls.add(url.href);}
  ids.add(item.id);
 }
 return true;
}
if(process.argv[1]&&import.meta.url===new URL('file:'+process.argv[1]).href){
 validateFeed(JSON.parse(readFileSync('data/music-opportunities.json','utf8')),JSON.parse(readFileSync('data/music-opportunity-sources.json','utf8')));
}
