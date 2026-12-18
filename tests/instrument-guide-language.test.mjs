import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const asset = readFileSync(new URL('../assets/instrument-guide-language.js', import.meta.url), 'utf8');
const page = readFileSync(new URL('../instrumentos/index.html', import.meta.url), 'utf8');

test('each instrument guide locale keeps the 8 categories and 9 retailer links', () => {
  const anchors = [...page.matchAll(/<a class="button" href="(https:\/\/www\.gear4music[^"]+)"/g)];
  assert.equal(anchors.length,9);
  for (const lang of ['en','es','fr','de','ja','zh','ar','ru','uk']) {
    const node = () => ({textContent:'text',setAttribute(){},querySelector:node,querySelectorAll:()=>[node()]});
    const cards = Array.from({length:8},(_,index) => ({...node(),id:index===1?'guitarras':'test',querySelectorAll:()=>index===1?[node(),node()]:[node()]}));
    const selectors = new Map(), querySelector = key => {
      if (!selectors.has(key)) selectors.set(key,node());
      return selectors.get(key);
    };
    const shortcuts = Array.from({length:8},node);
    const document = {
      documentElement:{lang:'pt',dir:'ltr'},
      querySelector,
      querySelectorAll: selector => selector === '.shop-card' ? cards :
        selector === '.shop-nav a' ? shortcuts : [node()]
    };
    const window = {};
    runInNewContext(asset, {document,window,URLSearchParams,Intl,location:{search:'?lang='+lang},localStorage:{getItem:()=>null}});
    assert.equal(document.documentElement.lang, lang==='zh'?'zh-Hans':lang);
    assert.equal(document.documentElement.dir, lang==='ar'?'rtl':'ltr');
    assert.match(document.title,/STUDIOSB6L/);
    assert.ok(querySelector('#shop-search').placeholder);
    assert.ok(window.b6lInstrumentCount(8));
    assert.ok(shortcuts.every(item=>item.textContent.length>7));
  }
});
