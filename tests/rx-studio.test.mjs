import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as file,readdirSync as dir} from 'node:fs';
test('every Raio-X recording has unique synchronized studio data',()=>{
 const assets=dir('assets').filter(p=>p.endsWith('-rx-studio.json'));
 const gallery=file('raio-x/index.html','utf8').split('<ul class="rx-home-grid">')[1].split('</ul>')[0];
 const titles=[...gallery.matchAll(/<strong>([^<]+)<\/strong>/g)].map(([,title])=>title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,''));
 assert.equal(new Set(titles).size,titles.length);
 const slugs=[...gallery.matchAll(/href="\/obras\/([^/]+)\/#listen"/g)].map(([,slug])=>slug+'-rx-studio.json');
 assert.deepEqual([...slugs].sort(),assets.sort());

 assert.equal(assets.filter(p=>p.includes('romeo-e-julieta')).length,1);
 const results=new Set();
 for(const path of assets){
  const slug=path.replace(/-rx-studio\.json$/,'');
  const page=file('obras/'+slug+'/index.html','utf8');
  assert.match(page,/Medição de Estúdio/);
  const versions=['romeo-analysis.js','rx-studio.js','rx-studio.css'].map(asset=>
   page.split('/assets/'+asset+'?v=')[1]?.split('"')[0]);
  assert.ok(versions[0]&&versions.every(v=>v===versions[0]),slug);
  const old=page.match(/data-rx-source="\/assets\/([^"]+)"/)[1];
  assert.ok(page.includes('data-rx-studio="/assets/'+path+'"'));
  const r=JSON.parse(file('assets/'+path,'utf8'));
  const original=JSON.parse(file('assets/'+old,'utf8'));
  assert.ok(Math.abs(r.duration-original.duration)<0.002,slug);
  assert.equal(r.fps,5);
  const b=Buffer.from(r.frames,'base64');
  assert.ok(r.version===1||r.version===2);
  const extended=r.version===2;
  const stride=extended?9:7;
  const loudnessOffset=extended?4:2;
  assert.equal(b.length,Math.ceil(r.duration*5-0.00001)*stride);
  assert.ok(b.some((v,i)=>i%stride===0&&(extended?b.readUInt16LE(i)>3600:v>144)));
  assert.equal(b[loudnessOffset],255);
  assert.ok(b.some((v,i)=>i%stride===loudnessOffset&&v!==255));
  results.add(r.frames);
 }
 assert.equal(results.size,assets.length);
});

test('the additional orchestral recordings use their own matching chart data and A/B windows',()=>{
 const recordings=[
  ['the-last-gate-of-europe',271.914667],
  ['clash-of-armor',302.954667],
  ['o-fortuna',213.930667],
  ['siegfrieds-funeral-march',323.136],
 ];
 const catalogue=file('raio-x/index.html','utf8');
 for(const [slug,duration] of recordings){
  const href='/obras/'+slug+'/#listen';
  assert.equal(catalogue.split('href="'+href+'"').length,2);
  const html=file('obras/'+slug+'/index.html','utf8');
  assert.match(html,new RegExp('https://soundcloud\\.com/banda6latinos/'+slug+'["<]'));
  assert.equal([...html.matchAll(/<canvas /g)].length,11);
  const studio=JSON.parse(file('assets/'+slug+'-rx-studio.json','utf8'));
  assert.equal(studio.version,2);
  assert.ok(Math.abs(studio.duration-duration)<.001);
  const excerpts=[...html.matchAll(/data-rx-clip="(\d+)" data-rx-length="12"/g)].map(([,s])=>Number(s));
  assert.equal(excerpts.length,2);
  assert.ok(excerpts[0]+12<=excerpts[1]&&excerpts[1]+12<=duration);
 }
});
