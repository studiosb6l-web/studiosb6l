import {validateInterestPreferences} from './interest-preferences.mjs';
import {editorialRelevance} from './interest-learning.mjs';
const normalize=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
// Metadata reading list, not verified reporting or Google advertising inventory.
export function selectInterestNews(preferences,catalog,{now=Date.now(),weights=[]}={}){
 const p=validateInterestPreferences(preferences);
 if(!p?.researchConsent||!p.topics.length)return {status:'consent_or_topics_required',items:[]};
 // This existing source is explicitly the English Google News edition. Never
 // pretend to apply country, opportunity or other-language filters it lacks.
 if(p.countries.length||p.opportunityTypes.length||p.languages.some(l=>!['en','english','inglês','ingles','anglais','englisch'].includes(l.toLowerCase())))return {status:'filters_not_supported_by_source',items:[]};
 const updated=Date.parse(catalog?.updated);
 if(!Number.isFinite(updated)||updated>now+300000||now-updated>86400000||!Array.isArray(catalog.items))return {status:'source_stale_or_invalid',items:[]};
 const learned=new Map(p.learningConsent?weights.filter(w=>typeof w.topic==='string'&&Number.isFinite(w.weight)&&Math.abs(w.weight)<=1).map(w=>[w.topic,w.weight]):[]);
 const seen=new Set(),items=[];
 for(const row of catalog.items.slice(0,500)){
  if(typeof row?.title!=='string'||row.title.length>500||!row.title.trim()||typeof row.source!=='string'||!row.source.trim()||row.source.length>120||!Array.isArray(row.categories))continue;
  const published=Date.parse(row.published);if(!Number.isFinite(published)||published>now+300000||now-published>30*86400000)continue;
  let url;try{url=new URL(row.url);}catch{continue;}
  if(url.origin!=='https://news.google.com'||!url.pathname.startsWith('/rss/articles/')||url.username||url.password||seen.has(url.href))continue;
  const haystack=' '+normalize(row.title+' '+row.categories.filter(c=>typeof c==='string').join(' '))+' ';
  const matchedTopics=p.topics.filter(t=>{const key=normalize(t);return key&&haystack.includes(' '+key+' ');});
  if(!matchedTopics.length)continue;
  seen.add(url.href);
  const score=editorialRelevance(Math.min(1,matchedTopics.length/3),matchedTopics.map(t=>learned.get(t.normalize('NFKC').trim().toLowerCase())??0),p.learningConsent);
  items.push({title:row.title.trim(),source:row.source.trim(),published:new Date(published).toISOString(),url:url.href,matchedTopics,score});
 }
 items.sort((a,b)=>b.score-a.score||b.published.localeCompare(a.published));
 return {status:'available',sourceUpdated:new Date(updated).toISOString(),items:items.slice(0,20)};
}
export async function readInterestNewsCatalog(transport=(...args)=>globalThis.fetch(...args)){
 const response=await transport('https://www.studiosb6l.com/assets/music-news.json',{redirect:'manual',signal:AbortSignal.timeout(10000),headers:{Accept:'application/json'}});
 if(!response.ok)throw Error('News source unavailable');
 const reader=response.body?.getReader();if(!reader)throw Error('News source empty');
 const chunks=[];let size=0;
 for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>1048576){await reader.cancel();throw Error('News source exceeds limit');}chunks.push(value);}
 const data=new Uint8Array(size);let offset=0;for(const c of chunks){data.set(c,offset);offset+=c.byteLength;}
 return JSON.parse(new TextDecoder().decode(data));
}
