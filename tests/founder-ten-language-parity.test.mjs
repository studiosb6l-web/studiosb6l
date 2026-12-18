import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const languages = { en:'en',pt:'pt-PT',es:'es',fr:'fr',de:'de',ja:'ja',zh:'zh-Hans',ar:'ar',ru:'ru',uk:'uk' };
const root = new URL('../', import.meta.url);
const read = name => readFileSync(new URL(name,root),'utf8');

test('Founder has the same biography, career, media and access actions for all ten languages', () => {
  for (const [locale, lang] of Object.entries(languages)) {
    const path = (locale==='en'?'':locale+'/')+'benvindo-da-silva/';
    const page = read(path+'index.html');
    assert.ok(page.includes('lang="'+lang+'" dir="'+(locale==='ar'?'rtl':'ltr')+'"'),locale+' reading direction');
    assert.ok(page.includes('rel="canonical" href="https://www.studiosb6l.com/'+path+'"'),locale+' canonical');
    assert.ok(page.includes('lang="'+lang+'" aria-current="page"'),locale+' selected language');
    assert.equal(page.match(/<nav class="language-nav"[^>]*>[\s\S]*?<\/nav>/)[0].match(/hreflang=/g).length,10,locale+' language links');
    assert.ok(page.includes('/assets/founder-locale-nav.js?v=1'),locale+' section-preserving navigation');
    for(const [section,count] of [['biography',7],['history',3]]) {
      const body = page.match(new RegExp('<section[^>]* id="'+section+'"[^>]*>[\\s\\S]*?<\\/section>'))[0];
      assert.equal((body.match(/<p(?:\s|>)/g)||[]).length,count,`${locale} ${section} paragraphs`);
    }
    for(const tag of ['start-listening','film-festival-submissions','keep-exploring','interview','supporters-entry','barcelona-after-dark','contact']){
      assert.ok(page.includes('id="'+tag+'"'),locale+' '+tag);
    }
    assert.equal((page.match(/<iframe\b/g)||[]).length,2,locale+' song players');
    assert.ok(page.includes('src="/assets/barcelona-meu-carnaval.mp4"'),locale+' film');
    for(const path of ['/music-store.html','/raio-x/','/mesa-de-stems/','/film-tv-music-licensing.html']){
      assert.ok(page.includes('href="'+path+'?lang='+locale+'"'),locale+' '+path+' language carry');
    }
    assert.ok(page.includes('href="/?lang='+locale+'"'),locale+' home');
    assert.doesNotMatch(page,/class="founder-more"/,locale+' English-only biography shortcut');
  }
});

test('Founder language switches preserve shared deep links and discard unrelated fragments',()=>{
  const vals = [{href:'https://www.studiosb6l.com/ja/benvindo-da-silva/'},{href:'https://www.studiosb6l.com/ar/benvindo-da-silva/'}];
  const loc={hash:'#interview'};
  const listeners={};
  runInNewContext(read('assets/founder-locale-nav.js'),{
    URL,location:loc,document:{querySelectorAll:()=>vals,getElementById:id=>id==='interview'?{}:null},
    window:{addEventListener:(type,fn)=>listeners[type]=fn}
  });
  assert.ok(vals.every(x=>x.href.endsWith('/#interview')));
  loc.hash='#unsupported';
  listeners.hashchange();
  assert.ok(vals.every(x=>!x.href.includes('#')));
});
