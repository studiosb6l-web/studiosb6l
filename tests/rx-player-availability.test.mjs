import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as file,existsSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const script=file('assets/rx-player-availability.js','utf8');
test('every public Raio-X work keeps its 11 charts, uses local covers, and has a fallback link',()=>{
 const gallery=file('raio-x/index.html','utf8').split('<ul class="rx-home-grid">')[1].split('</ul>')[0];
 const paths=[...gallery.matchAll(/href="\/obras\/([^/]+)\/#listen"/g)].map(([,s])=>'obras/'+s+'/index.html');
 assert.ok(paths.length>=23);
 assert.ok(paths.includes('obras/dominus-tecum/index.html'));
 for(const path of [...paths,'en/works/romeo-and-juliet/index.html']){
  const html=file(path,'utf8');
  assert.match(html,/<iframe hidden [^>]+data-rx-(?:studio-)?player\b|<iframe hidden data-rx-studio-player\b/);
  assert.match(html,/<p data-rx-player-status role="status">/);
  const origin='https://www.studiosb6l.com';
  const urls=[...html.matchAll(/(?:href|src|content)="((?:https?:|\/)[^"]+)"/g)].map(([,value])=>new URL(value,origin));
  assert.ok(urls.some(u=>u.origin==='https://soundcloud.com'&&u.pathname.startsWith('/banda6latinos/')));
  assert.ok(urls.every(u=>!u.hostname.endsWith('.sndcdn.com')));
  assert.equal((html.match(/<canvas /g)||[]).length,path.startsWith('en/')?3:11);
  for(const u of urls)if(u.pathname.startsWith('/assets/')&&/\.(png|jpg)$/.test(u.pathname)){
   assert.equal(u.origin,origin);
   assert.ok(existsSync(u.pathname.slice(1)),u.pathname);
  }
 }
});
function setup(lang){
 const frame=new EventTarget();
 frame.hidden=true;
 const status={hidden:false,textContent:'Loading'};
 let timeout;
 runInNewContext(script,{document:{documentElement:{lang},querySelector:s=>s.startsWith('iframe')?frame:status},setTimeout:f=>{timeout=f;return 7;},clearTimeout:id=>{assert.equal(id,7);timeout=undefined;}});
 return {frame,status,tick:()=>timeout?.()};
}
test('unreachable embeds never expose the browser error; real ready, including late ready, restores player',()=>{
 for(const lang of ['pt','pt-PT','en']){
  const {frame,status,tick}=setup(lang);
  assert.ok(frame.hidden);
  frame.dispatchEvent(new Event('load'));
  tick();
  assert.ok(frame.hidden);
  assert.match(status.textContent,/Facebook/);
  assert.equal(status.hidden,false);
  frame.dispatchEvent(new Event('b6l:raiox-reader-ready'));
  assert.equal(frame.hidden,false);
  assert.equal(status.hidden,true);
 }
});
test('healthy embed opens immediately on verified player readiness',()=>{
 const {frame,status,tick}=setup('pt');
 frame.dispatchEvent(new Event('b6l:raiox-reader-ready'));
 tick();
 assert.equal(frame.hidden,false);
 assert.equal(status.hidden,true);
 assert.equal(status.textContent,'Loading');
});
test('Dominus Tecum uses the Ave Maria master measurements and official player',()=>{
 const page=file('obras/dominus-tecum/index.html','utf8');
 const data=JSON.parse(file('assets/dominus-tecum-rx-data.json','utf8'));
 const studio=JSON.parse(file('assets/dominus-tecum-rx-studio.json','utf8'));
 assert.match(page,/<h1>Dominus Tecum \(Ave Maria\)<\/h1>/);
 assert.ok([...page.matchAll(/href="([^"]+)"/g)].map(([,s])=>new URL(s,'https://www.studiosb6l.com')).some(u=>u.origin==='https://soundcloud.com'&&u.pathname==='/banda6latinos/dominus-tecum'));
 assert.ok(Math.abs(data.duration-238.599979)<.002);
 assert.ok(Math.abs(data.duration-studio.duration)<.002);
 assert.match(page,/−8,4 LUFS/);
 assert.match(page,/−11,6 LUFS/);
 assert.match(page,/−7,4 LUFS/);
 assert.doesNotMatch(page,/drive\.google|data:audio|\.wav["']/i);
 const sitemap=[...file('sitemap.xml','utf8').matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map(([,value])=>new URL(value));
 assert.ok(sitemap.some(u=>u.origin==='https://www.studiosb6l.com'&&u.pathname==='/obras/dominus-tecum/'));
});
