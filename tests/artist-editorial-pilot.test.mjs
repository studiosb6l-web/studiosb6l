import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const root=new URL('../',import.meta.url);
const read=file=>readFileSync(new URL(file,root),'utf8');
const inventory=JSON.parse(read('data/artist-editorial-pilot.json'));
const entries=Object.entries(inventory);
test('pilot pages ship useful matching editorial HTML without eligibility or advertising changes',()=>{
 assert.equal(entries.length,3);
 for(const [slug,info] of entries){
  const html=read('concertos/artistas/'+slug+'/index.html');
  const section=html.match(/<section id="artist-editorial"[\s\S]*?<\/section>/)?.[0];
  assert.ok(section,slug);
  assert.ok(section.includes(info.headline),slug);
  for(const p of info.paragraphs)assert.ok(section.includes(p),slug);
  assert.doesNotMatch(section,/href="https?:|<iframe|<script/);
  assert.match(html,/<meta name="robots" content="noindex,follow">/);
  assert.ok(html.includes('https://www.studiosb6l.com/concertos/artistas/'+slug+'/'));
  assert.doesNotMatch(html,/<meta name="b6l-editorial-review" content="approved">/);
  assert.ok(!read('sitemap-artistas.xml').includes(slug));
 }
});
test('source-controlled editorial text and the committed pages are synchronized',()=>{
 const r=spawnSync('python3',['scripts/apply_artist_editorial_pilot.py','--check'],{cwd:root,encoding:'utf8'});
 assert.equal(r.status,0,r.stderr||r.stdout||r.error?.message);
});
