import test from 'node:test';
import assert from 'node:assert/strict';
import {selectInterestNews,readInterestNewsCatalog} from '../cloudflare/interest-news-feed.mjs';
const now=Date.now(),p={topics:['Ópera'],countries:[],languages:['en'],opportunityTypes:[],researchConsent:true,learningConsent:true,notifications:false,frequency:'off'};
const item=(id=1,patch={})=>({title:'Opera audition announced',source:'Fixture publisher',published:new Date(now-60000).toISOString(),url:'https://news.google.com/rss/articles/'+id,categories:['opera'],...patch});
const catalog=items=>({updated:new Date(now).toISOString(),items});
test('topic reading list uses existing metadata without inventing verification or deliveries',()=>{
 const result=selectInterestNews(p,catalog([item(),item()]),{now});assert.equal(result.items.length,1);assert.deepEqual(result.items[0].matchedTopics,['Ópera']);assert.equal(result.items[0].verified,undefined);assert.equal(result.items[0].source,'Fixture publisher');
 assert.equal(selectInterestNews({...p,researchConsent:false},catalog([item()]),{now}).items.length,0);
 for(const patch of [{countries:['Portugal']},{languages:['pt']},{opportunityTypes:['Auditions']}])assert.equal(selectInterestNews({...p,...patch},catalog([item()]),{now}).status,'filters_not_supported_by_source');
});
test('stale, future, malformed or untrusted news is excluded; output is bounded',()=>{
 assert.equal(selectInterestNews(p,{...catalog([item()]),updated:new Date(now-90000000).toISOString()},{now}).items.length,0);
 const bad=[item(1,{url:'https://evil.test/article'}),item(2,{url:'https://user:pass@news.google.com/rss/articles/a'}),item(3,{source:''}),item(4,{published:new Date(now+3600000).toISOString()}),item(5,{published:new Date(now-40*86400000).toISOString()}),item(6,{title:'Unrelated material',categories:['unrelated']})];
 assert.equal(selectInterestNews(p,catalog(bad),{now}).items.length,0);
 assert.equal(selectInterestNews(p,catalog(Array.from({length:60},(_,i)=>item(i))),{now}).items.length,20);
});
test('voluntary feedback affects ranking only with explicit learning consent',()=>{
 const prefs={...p,topics:['Opera','Piano']},data=catalog([item(1),item(2,{title:'Piano performance',categories:['piano']})]);
 assert.match(selectInterestNews(prefs,data,{now,weights:[{topic:'piano',weight:1}]}).items[0].title,/Piano/);
 assert.match(selectInterestNews({...prefs,learningConsent:false},data,{now,weights:[{topic:'piano',weight:1}]}).items[0].title,/Opera/);
});
test('source fetch is fixed, has no personal query or credentials, refuses redirects and large bodies',async()=>{
 const data=await readInterestNewsCatalog(async(url,options)=>{assert.equal(url,'https://www.studiosb6l.com/assets/music-news.json');assert.equal(options.redirect,'manual');assert.equal(options.credentials,undefined);assert.equal(options.body,undefined);return Response.json(catalog([item()]));});assert.equal(data.items.length,1);
 await assert.rejects(()=>readInterestNewsCatalog(async()=>new Response(null,{status:302,headers:{Location:'https://evil.test/'}})));
 await assert.rejects(()=>readInterestNewsCatalog(async()=>new Response('x'.repeat(1048577))));
});
