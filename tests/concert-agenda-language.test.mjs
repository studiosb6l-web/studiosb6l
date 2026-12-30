import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const asset = readFileSync(new URL('../assets/concert-agenda-language.js', import.meta.url), 'utf8');
const page = readFileSync(new URL('../concertos/index.html', import.meta.url), 'utf8');
const init = (search, preference) => {
  const mock = new Map(), node = sel => {
    if (!mock.has(sel)) mock.set(sel, {
      setAttribute(attr, val) { this[attr] = val; },
      closest(selector) { return node(selector); },
      querySelectorAll: () => []
    });
    return mock.get(sel);
  };
  const doc = {
    documentElement: {lang:'pt', dir:'ltr'},
    querySelectorAll: sel => [node(sel)],
    getElementById: node
  };
  const window = {};
  runInNewContext(asset, {document:doc,window,URLSearchParams,Intl,location:{search},localStorage:{getItem:()=>preference}});
  return {doc,node,ui:window.b6lConcertAgenda};
};

test('concerts keep the one canonical route and translate search, ticket and result controls in ten languages', () => {
  assert.match(page, /rel="canonical" href="https:\/\/www.studiosb6l.com\/concertos\/"/);
  assert.match(page, /assets\/ticket-agenda\/agenda\.js/);
  for (const id of ['ticket-country','ticket-city','ticket-query','ticket-results','ticket-all'])
    assert.ok(page.includes('id="'+id+'"'), id);
  assert.match(page,/rel="sponsored noopener noreferrer"/);
  const locales = ['pt','en','es','fr','de','ja','zh','ar','ru','uk'];
  const labels = new Set();
  for (const lang of locales) {
    const {doc,node,ui} = init('?lang=' + lang);
    assert.equal(doc.documentElement.lang, lang === 'zh' ? 'zh-Hans' : lang);
    assert.equal(doc.documentElement.dir, lang === 'ar' ? 'rtl' : 'ltr');
    for (const key of ['buy','official','missing','detail','result']) assert.ok(ui[key]);
    assert.ok(ui.number(5));
    labels.add(ui.buy);
    if (lang !== 'pt') {
      assert.ok(node('.b6l-search-action').textContent);
      assert.ok(node('agenda-q').placeholder);
      assert.ok(node('b6l-modal-close')['aria-label']);
    }
  }
  assert.equal(labels.size, locales.length);
});

test('the explicit locale overrides browser preference; invalid values do not break the original route', () => {
  assert.equal(init('?lang=ja','ar').doc.documentElement.lang, 'ja');
  assert.equal(init('?lang=unknown','uk').doc.documentElement.lang, 'uk');
  assert.equal(init('?lang=unknown','bad').doc.documentElement.lang, 'pt');
});
