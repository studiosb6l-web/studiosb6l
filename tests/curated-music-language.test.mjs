import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const body = readFileSync(new URL('../assets/curated-music-language.js', import.meta.url), 'utf8');
const read = file => readFileSync(new URL('../'+file, import.meta.url), 'utf8');

test('curated music public shell has complete ten-locale copy and preserves canonical listings and application route', () => {
  const values = Array.from(body.matchAll(/^    (\w+): '([^\n]*)'/gm));
  assert.deepEqual(values.map(([,lang])=>lang), ['en','pt','es','fr','de','ja','zh','ar','ru','uk']);
  assert.ok(values.every(([, ,copy])=>copy.split('|').length===23));
  const root='oportunidades/musica/';
  for (const [file,lang] of [[root+'index.html','en'],[root+'pt/index.html','pt']]) {
    const source=read(file);
    assert.ok(source.includes('<html lang="'+lang+'">'));
    assert.match(source, /<link rel="canonical" href="https:\/\/www\.studiosb6l\.com\/oportunidades\/musica\/(?:pt\/)?"/);
    assert.match(source, /curated-music-language.*?curated-music-opportunities/s);
    assert.match(source, /<a class="cta" href="https:\/\/studiosb6l-artists-api.studiosb6l.workers.dev\/oportunidades\/vocalistas\/candidaturas\/(?:\?lang=pt)?"/);
    assert.ok([...source.matchAll(/<article data-expires="/g)].length>=60);
    assert.ok(source.includes('<select id="b6l-curated-language" class="b6l-unified-language-picker" hidden>'));
  }
});

test('locale chooser keeps hash/filters intact and retains existing EN/PT crawlable routes', () => {
  const node=()=>({lang:'',dir:'',textContent:'',setAttribute(){},addEventListener(key,fn){this[key]=fn},append(){}});
  const header = node(), links = [node(),node()];
  links[0].href='https://www.studiosb6l.com/oportunidades/';
  header.querySelector=selector=>selector==='a'?links[0]:links[1];
  const menu=node();
  const document = {documentElement:{lang:'en'},createElement:node, getElementById:()=>menu,
    querySelector:selector=>selector==='main > nav'?header:node(),querySelectorAll:()=>[node()]};
  const location = new URL('https://www.studiosb6l.com/oportunidades/musica/?lang=ja&test=1#voice');
  location.assign=next=>{location.next=next};
  const window={};
  runInNewContext(body,{window,document,URL,URLSearchParams,location,localStorage:{getItem:()=>null,setItem(){}}});
  assert.equal(document.documentElement.lang,'ja');
  assert.equal(window.b6lCuratedUrgent,'急募');
  assert.equal(menu.value,'ja');
  menu.value='pt'; menu.change();
  assert.equal(location.next,'https://www.studiosb6l.com/oportunidades/musica/pt/?lang=pt&test=1#voice');
  menu.value='ar'; menu.change();
  assert.equal(location.next,'https://www.studiosb6l.com/oportunidades/musica/?lang=ar&test=1#voice');
});
