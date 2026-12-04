import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const paths=['obras/vivaldi','en/works/vivaldi'];
const providers=['open.spotify.com/track/','music.amazon.com/tracks/','music.youtube.com/watch?v='];
for(const path of paths)test(`${path}: seven distinct track links, each with three direct destinations`,()=>{
 const h=readFileSync(path+'/index.html','utf8');
 assert.ok(h.includes(`rel="canonical" href="https://www.studiosb6l.com/${path}/"`));
 assert.ok(h.includes('/assets/analytics-consent.js'));
 assert.ok(!h.includes('<iframe')&&!h.includes('autoplay'));
 const rows=h.split('<li id="').slice(1);
 assert.equal(rows.length,7);
 const idAndProviders=rows.map(row=>{
  const id=row.split('"')[0];
  const actions=row.split('</li>')[0];
  assert.ok(actions.includes('href="#'+id+'"'));
  const links=providers.map(domain=>{
   const t=actions.split('href="https://'+domain);
   assert.equal(t.length,2);
   return t[1].split('"')[0];
  });
  return [id,...links];
 });
 for(let col=0;col<4;col++)assert.equal(new Set(idAndProviders.map(x=>x[col])).size,7);
 assert.ok(h.includes('href="/film-tv-music-licensing.html"'));
});
test('track copy uses only the canonical path and song fragment',async()=>{
 const code=readFileSync('assets/vivaldi-listen.js','utf8'),urls=[],status={};
 const song={id:'the-four-seasons'};
 const button={hidden:true,closest:()=>song,dataset:{copySuccess:'ok'},addEventListener:(t,cb)=>{assert.equal(t,'click');button.click=cb;}};
 runInNewContext(code,{URL,document:{querySelectorAll:()=>[button],getElementById:()=>status},navigator:{clipboard:{writeText:async u=>urls.push(u)}},location:{origin:'https://www.studiosb6l.com',pathname:'/obras/vivaldi/',search:'?utm_source=campaign'}});
 assert.equal(button.hidden,false);
 await button.click();
 assert.deepEqual(urls,['https://www.studiosb6l.com/obras/vivaldi/#the-four-seasons']);
 assert.equal(status.textContent,'ok');
});
