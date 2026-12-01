import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../assets/artist-profile-language.js',import.meta.url),'utf8');
const loader=source.slice(source.indexOf('/* Advertising remains off'),source.indexOf("\n(function(){if(document.querySelector('script[src=\"/assets/music-news-widget.js\"]'))"));
const approved={enabled:true,googleApprovalVerified:true,certifiedCmpVerified:true,publisherId:'ca-pub-2903725969225481'};
async function run(config,{path='/concertos/artistas/example/',webdriver=false,ua='Mozilla/5.0',tc,cmp=true,review='approved',robots='index,follow'}={}){
 const scripts=[];let requests=0,reloads=0,listener;
 const context={navigator:{webdriver,userAgent:ua},location:{pathname:path,reload(){reloads++;}},document:{readyState:'complete',querySelector(selector){if(selector==='meta[name="b6l-editorial-review"]')return review?{content:review}:null;if(selector==='meta[name="robots"]')return {content:robots};return null;},createElement(){return {};},head:{append(s){scripts.push(s);}}},fetch:async()=>{requests++;return {ok:true,json:async()=>config};},window:cmp?{__tcfapi(_a,_v,cb){listener=cb;}}:{}};
 vm.runInNewContext(loader,context);await new Promise(resolve=>setImmediate(resolve));
 if(tc)listener?.(tc,true);
 return {scripts,requests,get reloads(){return reloads;},listener};
}
const granted={cmpStatus:'loaded',eventStatus:'tcloaded',gdprApplies:true,tcString:'consent',purpose:{consents:{1:true,3:true,4:true}},vendor:{consents:{755:true}}};
test('shipped configuration never requests Google ads',async()=>{const config=JSON.parse(readFileSync(new URL('../assets/profile-advertising.json',import.meta.url)));assert.equal(config.enabled,false);assert.equal((await run(config,{tc:granted})).scripts.length,0);});
test('approval, certified CMP, publisher and consent are all mandatory',async()=>{
 for(const field of ['enabled','googleApprovalVerified','certifiedCmpVerified'])assert.equal((await run({...approved,[field]:false},{tc:granted})).scripts.length,0);
 for(const tc of [{...granted,gdprApplies:undefined},{...granted,purpose:{}},{...granted,vendor:{}},{...granted,cmpStatus:'error'}])assert.equal((await run(approved,{tc})).scripts.length,0);
 assert.equal((await run(approved,{cmp:false})).scripts.length,0);
 assert.equal((await run({...approved,publisherId:'invalid'},{tc:granted})).scripts.length,0);
});
test('bots and nonprofile pages never request advertising configuration',async()=>{for(const opts of [{webdriver:true},{ua:'Googlebot'},{path:'/conta/'},{path:'/concertos/artistas/'}])assert.equal((await run(approved,opts)).requests,0);});
test('CMP updates load once and withdrawing consent reloads the document',async()=>{const result=await run(approved,{tc:granted});assert.equal(result.scripts.length,1);assert.match(result.scripts[0].src,/client=ca-pub-2903725969225481$/);result.listener(granted,true);assert.equal(result.scripts.length,1);result.listener({...granted,vendor:{}},true);assert.equal(result.reloads,1);});

test('unreviewed or excluded profiles never request ad configuration',async()=>{for(const opts of [{review:null},{review:"pending"},{robots:"noindex,follow"}])assert.equal((await run(approved,opts)).requests,0);});
