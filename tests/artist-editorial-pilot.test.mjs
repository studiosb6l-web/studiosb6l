import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const root=new URL('../',import.meta.url);
const read=file=>readFileSync(new URL(file,root),'utf8');
const inventory=JSON.parse(read('data/artist-editorial-pilot.json'));
const pages={
 'ana-free-q6367':{
  headings:['Da câmara à rádio','Uma canção fora do YouTube'],
  approved:['https://www.rtp.pt/programa/tv/p24878/e20','https://www.youtube.com/watch?v=clnHo0ZWayc','https://music.amazon.in/albums/B003DO4L3M']
 },
 'frances-ruffelle-q466934':{
  headings:['Uma personagem em dois palcos','Do musical à Eurovisão'],
  approved:inventory['frances-ruffelle-q466934'].sources.map(source=>source.url)
 },
 'joan-almedilla-q539331':{
  headings:['Broadway e grandes digressões','Uma passagem por Jesus Christ Superstar'],
  approved:['https://www.ibdb.com/broadway-cast-staff/joan-almedilla-83958','https://www.joanalmedilla.com/media/miss-saigon','https://www.joanalmedilla.com/media/les-miserables','https://muny.org/show/southpacific/']
 }
};
const publicMap=read('sitemap.xml'), artistMap=read('sitemap-artistas.xml'), origin='https://www.studiosb6l.com';
test('only the three approved original artist guides are indexed here, with verifiable sources and no eligibility or advertising changes',()=>{
 assert.deepEqual(Object.keys(pages).sort(),Object.keys(inventory).sort());
 for(const [slug,{headings,approved}] of Object.entries(pages)){
  const route='/concertos/artistas/'+slug+'/', html=read(route.slice(1)+'index.html');
  const main=html.match(/<main>[\s\S]*?<\/main>/)?.[0];
  assert.ok(main,slug);
  assert.ok(main.includes('<h1>'+inventory[slug].artist+'</h1>'),slug);
  for(const heading of headings)assert.ok(main.includes('<h2>'+heading+'</h2>'),slug);
  assert.deepEqual([...main.matchAll(/href="(https?:[^"]+)"/g)].map(([,href])=>href).sort(),[...approved].sort());
  assert.doesNotMatch(main,/<iframe\b|<form\b|<script\b|checkout|adsbygoogle/i);
  assert.match(html,/<meta name="b6l-artist-editorial" content="original-profile">/);
  assert.match(html,/<meta name="robots" content="index,follow">/);
  assert.doesNotMatch(html,/<meta name="b6l-editorial-review" content="approved">|adsbygoogle/);
  assert.ok(html.includes('<link rel="canonical" href="'+origin+route+'">'));
  assert.equal(publicMap.split('<loc>'+origin+route+'</loc>').length,2);
  assert.ok(!artistMap.includes(slug));
 }
 for(const route of ['/admin/','/perfil/','/oportunidades/ver/']){
  assert.match(read(route.slice(1)+'index.html'),/<meta name="robots" content="noindex(?:,[^"]*)?">/);
  assert.ok(!publicMap.includes('<loc>'+origin+route+'</loc>'));
  assert.ok(!artistMap.includes('<loc>'+origin+route+'</loc>'));
 }
});
test('source-controlled editorial text and the committed pages are synchronized',()=>{
 const r=spawnSync('python3',['scripts/apply_artist_editorial_pilot.py','--check'],{cwd:root,encoding:'utf8'});
 assert.equal(r.status,0,r.stderr||r.stdout||r.error?.message);
});
test('the legacy pilot renderer still rejects early indexing and approval outside its hold',()=>{
 const check=[
  'import json',
  'from pathlib import Path',
  'from scripts.apply_artist_editorial_pilot import render',
  "records = json.loads(Path('data/artist-editorial-pilot.json').read_text(encoding='utf-8'))",
  "record = records['ana-free-q6367']",
  "for directive in ('<meta name=\"robots\" content=\"index,follow\">', '<meta name=\"robots\" content=\"noindex,follow\"><meta name=\"b6l-editorial-review\" content=\"approved\">'):",
  '    try:',
  '        render(directive, record, records)',
  '    except ValueError as error:',
  "        assert 'separate editorial publication hold' in str(error)",
  '    else:',
  "        raise AssertionError('The unapproved pilot escaped the publication hold')",
 ].join('\n');
 const r=spawnSync('python3',['-B','-c',check],{cwd:root,encoding:'utf8'});
 assert.equal(r.status,0,r.stderr||r.stdout||r.error?.message);
});
