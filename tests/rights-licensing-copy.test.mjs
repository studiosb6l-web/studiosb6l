import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const localeKeys = ['ar','de','en','es','fr','ja','pt','ru','uk','zh'];
const scope = {
  ar: /التأليف الموسيقي وحقوق التسجيل المحدّد للاستخدام المقترح.+كتابيًا/,
  de: /Komposition und der konkreten Aufnahme.+vorgesehenen Einsatz.+schriftlich/,
  en: /composition and the specific recording.+proposed use.+in writing/,
  es: /composición y de la grabación concreta.+uso propuesto.+por escrito/,
  fr: /composition et de l’enregistrement concerné.+l’utilisation envisagée.+par écrit/,
  ja: /用途に関して、楽曲と対象音源の権利を確認.+書面/,
  pt: /composição e da gravação específica.+uso proposto.+por escrito/,
  ru: /произведение и конкретную запись.+предполагаемого использования.+письменно/,
  uk: /твір і конкретний запис.+запропонованого використання.+письмово/,
  zh: /拟议用途核查词曲作品和具体录音的权利.+书面/
};

test('both rights panels keep the original anchor, attribution and single enquiry destination', () => {
  for (const file of ['index.html','catalogue.html']) {
    const source = read(file);
    const panel = source.match(/<section class="section" id="rights-register">([\s\S]+?)<\/section>/)[1];
    assert.match(panel,/<h3 data-home-onestop-heading>Direct music licensing enquiries<\/h3>/);
    assert.match(panel,/<p id="rights-onestop-copy">Contact STUDIOSB6L directly about sync licensing\./);
    assert.match(panel,scope.en);
    assert.match(panel,/<strong>BANDA 6 LATINOS<\/strong><br>STUDIOSB6L<br>Benvindo Pereira da Silva Ferreira/);
    assert.match(panel,/id="rights-contact-action" href="mailto:studiosb6l@gmail.com\?subject=STUDIOSB6L%20-%20Rights%20and%20Licensing%20Enquiry"/);
    assert.doesNotMatch(panel,/\b100\s*%|One[- ]Stop|independently manages/i);
  }
});

test('ten locales keep full rights data and verify the rights of the specific recording and proposed use', () => {
  const layouts = ['index.html','catalogue.html'].map(file => {
    const source = read(file);
    const ids = JSON.parse(source.match(/const rightsTranslationIds=(\[[^\n]*?\]);/)[1]);
    const dictionary = JSON.parse(source.match(/const rightsTranslations=(\{[^\n]*?\});/)[1]);
    assert.equal(ids.length,11);
    assert.equal(ids[5],'rights-onestop-copy');
    assert.deepEqual(Object.keys(dictionary).sort(),localeKeys);
    for (const [locale,fields] of Object.entries(dictionary)) {
      assert.equal(fields.length, ids.length,locale);
      assert.ok(fields.every(Boolean),locale);
      assert.match(fields[5],scope[locale]);
      assert.doesNotMatch(fields[5],/\b100\s*%|One[- ]Stop/i);
    }
    return dictionary;
  });
  assert.deepEqual(layouts[0],layouts[1]);
  const shared = read('assets/home-catalogue-copy.js');
  const catalogueHeaders = Array.from(shared.matchAll(/^    (\w+): '([^\n]+)'/gm),([,lang,values])=>[lang,values.split('|')])
    .filter(([,fields])=>fields.length===29);
  assert.deepEqual(catalogueHeaders.map(([lang])=>lang).sort(),localeKeys);
  assert.equal(new Set(catalogueHeaders.map(([,fields])=>fields[28])).size,10);
  for (const [lang,fields] of catalogueHeaders) {
    assert.ok(fields.every(Boolean),lang);
    assert.doesNotMatch(fields[28],/\b100\s*%|One[- ]Stop/i);
  }
  assert.match(shared,/set\(document\.querySelector\('\[data-home-onestop-heading\]'\), 28\)/);
});

test('fresh heading asset loads and locale variants resolve to the correct rights copy', () => {
  for (const file of ['index.html','catalogue.html']) {
    const source = read(file);
    const assetVersion = file==='index.html' ? '5-home-plans-title' : '3';
    assert.ok(source.includes(`src="/assets/home-catalogue-copy.js?v=${assetVersion}"`), file);
    const script = source.match(/<script>(const rightsTranslationIds=.*?)<\/script>/s)[1];
    let actual;
    const document = { documentElement: {lang:'zh-Hans'}, addEventListener(_type,handler){handler()},
      getElementById(id) { return id==='language' ? {addEventListener(){}} :
        (id==='rights-onestop-copy'?{set textContent(text){actual=text;}}:null); } };
    runInNewContext(script,{document});
    assert.match(actual,scope.zh);
  }
});
