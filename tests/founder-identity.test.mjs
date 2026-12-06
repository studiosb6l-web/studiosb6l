import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('index.html');
const root = 'https://www.studiosb6l.com/';
const nodes = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .flatMap(([,body]) => JSON.parse(body)['@graph'] ?? []);
const byId = fragment => nodes.find(node => node['@id'] === root + '#' + fragment);

test('one visible founder, organization and music group share stable references', () => {
  const author = byId('founder'), org = byId('organization'), group = byId('musicgroup');
  assert.equal(nodes.filter(n => n['@type'] === 'Person').length,1);
  assert.equal(author.url, root + '#founder');
  assert.deepEqual(author.worksFor, {'@id':org['@id']});
  assert.deepEqual(org.founder, {'@id':author['@id']});
  assert.deepEqual(group.founder, group.member);
  assert.deepEqual(group.founder, org.founder);
  assert.deepEqual(byId('website').publisher, author.worksFor);
  assert.match(html, /id="founder"/);
});
test('existing portrait is crawlable and identity links do not confuse the band with the founder', () => {
  const author = byId('founder'), group = byId('musicgroup');
  const portrait = new URL(author.image);
  assert.equal(portrait.origin, new URL(root).origin);
  assert.ok(html.includes('src="' + portrait.pathname + '"'));
  assert.ok(readFileSync(new URL('..' + portrait.pathname, import.meta.url)).length > 10000);
  assert.deepEqual(author.sameAs, ['https://filmfreeway.com/BenvindoSilva']);
  assert.ok(group.sameAs.includes('https://soundcloud.com/banda6latinos'));
  assert.ok(!JSON.stringify(nodes).includes('https://soundcloud.com"'));
  assert.match(read('sitemap.xml'), /<loc>https:\/\/www\.studiosb6l\.com\/<\/loc><lastmod>\d{4}-\d{2}-\d{2}(?:T[^<]+)?<\/lastmod>/);
});

const translations = JSON.parse(html.match(/const b6lFounderBiography=(.+);\nfunction setLanguage/)[1]);
test('only approved biography facts appear, and the public birthplace abbreviation is preserved', () => {
  const author = byId('founder');
  assert.equal(author.birthDate, '1974-12-20');
  assert.equal(author.nationality.name, 'Portugal');
  assert.equal(author.birthPlace.name, 'Alenquer, Portugal');
  assert.equal(author.homeLocation.name, 'Barcelona, Spain');
  assert.match(translations.pt[0], /Olhal… \(Alenquer\), Portugal/);
  assert.match(translations.pt[0], /20 de dezembro de 1974/);
});
test('every page language shows the new biography and keeps the approved sequence', () => {
  assert.deepEqual(Object.keys(translations).sort(), ['ar','de','en','es','fr','ja','pt','ru','uk','zh']);
  for (const paragraphs of Object.values(translations)) {
    assert.equal(paragraphs.length,4);
    assert.ok(paragraphs[0].includes('Olhal…'));
    assert.ok(paragraphs[1].indexOf('S.F.O.')>=0);
    assert.ok(paragraphs[1].indexOf('Escola de Música de Alverca do Ribatejo')>paragraphs[1].indexOf('S.F.O.'));
  }
  assert.equal(byId('founder').alumniOf.name, 'Escola de Música de Alverca do Ribatejo');
  assert.match(translations.pt[1], /^Deu os primeiros passos na música com o pai\./);
  assert.match(translations.pt[3], /propriedade intelectual.*execução pública.*submetidas a festivais internacionais de cinema/);
  assert.match(html, /b6lFounderBiography\[lang\]/);
  assert.match(html, /id="b6l-founder-copy-3">Alongside composing/);
});
