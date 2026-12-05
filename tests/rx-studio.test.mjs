import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as file,readdirSync as dir} from 'node:fs';
test('every Raio-X recording has unique synchronized studio data',()=>{
 const assets=dir('assets').filter(p=>p.endsWith('-rx-studio.json'));
 assert.equal(assets.length,11);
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
  assert.equal(b.length,Math.ceil(r.duration*5-0.00001)*7);
  assert.ok(b.some((v,i)=>i%7===0&&v>=236));
  assert.equal(b[2],255);
  assert.ok(b.some((v,i)=>i%7===2&&v!==255));
  results.add(r.frames);
 }
 assert.equal(results.size,11);
});
