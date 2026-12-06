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

test('only approved biography facts appear, and the public birthplace abbreviation is preserved', () => {
  const author = byId('founder');
  assert.equal(author.birthDate, '1974-12-20');
  assert.equal(author.nationality.name, 'Portugal');
  assert.equal(author.birthPlace.name, 'Alenquer, Portugal');
  assert.equal(author.homeLocation.name, 'Barcelona, Spain');
  assert.match(html, /Olhal… \(Alenquer\), Portugal/);
  assert.match(html, /datetime="1974-12-20">20 December 1974<\/time>/);
});

test('the musical bio includes the ensemble without expanding its initials', () => {
  assert.match(html, /id="b6l-founder-musical-path">[^<]*S\.F\.O\./);
});

test('the named music school matches the founder biography', () => {
  assert.equal(byId('founder').alumniOf.name, 'Escola de Música de Alverca');
  assert.match(html, /studied music at Escola de Música de Alverca and played with the S\.F\.O\./);
});

test('later training is summarized without claiming qualifications', () => {
  assert.match(html, /courses and hands-on work in music production and audio engineering/);
  const line = html.match(/id="b6l-founder-musical-path">([^<]+)<\/span>/)?.[1];
  assert.ok(line && !/certif|degree/i.test(line));
});
