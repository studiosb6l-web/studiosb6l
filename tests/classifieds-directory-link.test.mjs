import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const script = readFileSync(new URL('../assets/music-classifieds.js', import.meta.url), 'utf8');

for (const [lang, text, empty] of [
  ['pt', 'Ver oportunidades verificadas', /anúncios da comunidade/],
  ['en', 'Explore verified opportunities', /community listings/],
  ['ja', '確認済みの募集を探す', /承認済み/],
  ['zh', '浏览已核实的机会', /获批/],
  ['ar', 'تصفّح الفرص الموثّقة', /معتمدة/],
  ['ru', 'Смотреть проверенные предложения', /Одобренных объявлений/],
  ['uk', 'Переглянути перевірені пропозиції', /Схвалених оголошень/],
]) {
  test(`the ${lang} empty state labels the community feed and keeps the separate directory link usable`, async () => {
    const make = () => ({
      nodes: new Map(),
      append() {},
      setAttribute() {},
      querySelector(selector) {
        if (!this.nodes.has(selector)) this.nodes.set(selector, make());
        return this.nodes.get(selector);
      },
    });
    let section;
    const context = {
      document: {
        documentElement: { lang },
        head: make(),
        body: { append(node) { section = node; } },
        createElement: make,
        querySelector: () => null,
      },
      MutationObserver: class { observe() {} },
      fetch: async () => ({ ok: true, json: async () => ({ opportunities: [] }) }),
    };
    await vm.runInNewContext(script, context);
    await new Promise(setImmediate);
    assert.match(section.innerHTML, /class="b6l-cl-directory"/);
    const directory = section.nodes.get('.b6l-cl-directory');
    assert.equal(directory.textContent, text);
    assert.equal(directory.href, '/oportunidades/?lang=' + lang);
    const card = section.nodes.get('.b6l-cl-item');
    assert.match(card.nodes.get('h3').textContent, empty);
    assert.equal(card.nodes.get('.b6l-cl-view').hidden, true);
  });
}
