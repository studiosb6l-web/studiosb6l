import assert from 'node:assert/strict';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {readFileSync as file} from 'node:fs';
const path = '/obras/before-forever/';
const domain='https://www.studiosb6l.com';
const src = file('assets/raiox-campaign-analytics.js','utf8');
const playback = file('assets/romeo-analysis.js','utf8');
function fixture({url=domain+path,preference='yes'}={}) {
 const scripts=[], window={};
 let pref=preference;
 const document={documentElement:{lang:'pt'},referrer:'https://example.test/member/private-email@example.test',
   head:{appendChild:script=>scripts.push(script)},getElementById:()=>null, createElement:()=>({})};
 runInNewContext(src,{location:new URL(url),URLSearchParams,window,document,
   localStorage:{getItem:key=>{assert.equal(key,'studiosb6l_analytics_consent');return pref;}}});
 const calls=()=> (window.dataLayer||[]).map(args=>Array.from(args));
 return {scripts,window,calls,api:window.B6LRaioxAnalytics,setPref:p=>{pref=p;}};
}
function play(a,start=0) { a.begin(); for(const n of [start,start+300,start+600]) a.progress(n); }
test('loading, seeking, and paused updates are not plays',()=>{
 const f=fixture();
 f.api.progress(20); f.api.begin(); f.api.seek(); f.api.progress(61000);
 assert.equal(f.calls().length,0);
 f.api.stop(); for(const n of [61200,61600,61800]) f.api.progress(n);
 assert.equal(f.calls().length,0);
 assert.equal(f.scripts.length,0);
});
test('unconsented playback does not load or emit, and consent starts a new sample',()=>{
 const f=fixture({preference:null});
 play(f.api); f.setPref('no'); play(f.api,20000);
 assert.equal(f.scripts.length,0);
 f.setPref('yes'); f.api.progress(40000);
 assert.equal(f.scripts.length,0);
 f.api.progress(40300);f.api.progress(40600);
 assert.equal(f.scripts.length,1);
});
test('consented contiguous actual play emits once with fixed attribution and safe location',()=>{
 const f=fixture({url:domain+path+'?lang=pt&utm_source=linkedin&utm_medium=organic_social&utm_campaign=raiox#listen'});
 play(f.api,1200);play(f.api,31000);
 const c=f.calls();
 assert.equal(f.scripts.length,1);
 assert.equal(f.scripts[0].referrerPolicy,'no-referrer');
 assert.equal(c.filter(x=>x[0]==='event').length,1);
 const [,name,fields]=c.find(x=>x[0]==='event');
 assert.equal(name,'raio_x_play');
 assert.equal(fields.track_key,'before_forever');
 assert.equal(fields.entry_source,'linkedin');
 assert.equal(fields.page_location,domain+path);
 assert.equal(fields.page_referrer,domain+'/');
 assert.equal(fields.ignore_referrer,true);
 const config=c.find(x=>x[0]==='config')[2];
 assert.equal(config.send_page_view,false);
 assert.equal(config.allow_ad_personalization_signals,false);
 assert.doesNotMatch(JSON.stringify(c),/private-email|#listen|utm_source|lang=pt/);
});
test('noncanonical URLs, arbitrary queries, duplicates, hashes, referrers and arbitrary campaign labels are not forwarded',()=>{
 for(const bad of [
  'https://other.example'+path,domain+'/raio-x/',
  domain+path+'?email=private@example.test',
  domain+path+'?utm_source=linkedin&token=x',
  domain+path+'?lang=en&lang=pt',domain+path+'#verify=secret',
  domain+path+'?utm_source=private&media=organic_social&campaign=raiox',
  domain+path+'?utm_source=youtube&utm_medium=private&utm_campaign=raiox'
 ]){
  const f=fixture({url:bad});assert.equal(f.api,undefined,bad);assert.equal(f.scripts.length,0);
 }
 const yp='/obras/theatrical-vicious-circle/';
 const f=fixture({url:domain+yp+'?utm_source=youtube&utm_medium=organic_social&utm_campaign=raiox'});
 play(f.api);
 assert.equal(f.calls().at(-1)[2].track_key,'theatrical_vicious_circle');
 assert.equal(f.calls().at(-1)[2].entry_source,'youtube');
});
test('only promoted pages load the scoped script, and the optional hook follows verified progression',()=>{
 for(const route of [path,'/obras/theatrical-vicious-circle/']){
  const html=file('.'+route+'index.html','utf8');
  assert.match(html,/raiox-campaign-analytics\.js\?v=1/);
  assert.match(html,/romeo-analysis\.js\?v=rx-campaign-1/);
 }
 assert.doesNotMatch(file('obras/romeo-e-julieta/index.html','utf8'),/raiox-campaign-analytics/);
 assert.match(playback,/player\.bind\(E\.PLAY_PROGRESS[\s\S]{0,80}if\(verified\)metrics\('progress',ms\)/);
 assert.match(playback,/try\{window\.B6LRaioxAnalytics\?\.\[action\]\?\.\(value\);\}catch\{\}/);
});
