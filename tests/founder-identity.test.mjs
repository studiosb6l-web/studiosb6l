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
  assert.equal(author.url, root + 'benvindo-da-silva/');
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
  assert.equal(portrait.pathname, '/assets/STUDIOSB6L_Fundador_Oficial.png');
  assert.ok(readFileSync(new URL('..' + portrait.pathname, import.meta.url)).length > 10000);
  const gateway = html.match(/<section id="founder"[^>]*>[\s\S]*?<\/section>/)?.[0];
  assert.ok(gateway, 'visible homepage founder gateway');
  assert.match(gateway, /<a [^>]*id="b6l-founder-profile-link"[^>]*href="\/benvindo-da-silva\/"/);
  assert.doesNotMatch(gateway, /<img\b/, 'the homepage founder link intentionally has no thumbnail');
  assert.match(read('benvindo-da-silva/index.html'), /<img [^>]*src="\/assets\/benvindo-da-silva-portrait\.webp"/);
  const webp = readFileSync(new URL('../assets/benvindo-da-silva-portrait.webp', import.meta.url));
  assert.ok(webp.length > 10000);
  assert.equal(webp.subarray(0,4).toString(), 'RIFF');
  assert.equal(webp.subarray(8,12).toString(), 'WEBP');
  assert.deepEqual(author.sameAs, ['https://filmfreeway.com/BenvindoSilva']);
  assert.ok(group.sameAs.includes('https://soundcloud.com/banda6latinos'));
  assert.ok(!JSON.stringify(nodes).includes('https://soundcloud.com"'));
  assert.match(read('sitemap.xml'), /<loc>https:\/\/www\.studiosb6l\.com\/<\/loc><lastmod>\d{4}-\d{2}-\d{2}(?:T[^<]+)?<\/lastmod>/);
});

const biographyDefinition = html.match(/^const b6lFounderBiography=(.+);$/m);
assert.ok(biographyDefinition, 'The shared home includes the founder biography data');
const translations = JSON.parse(biographyDefinition[1]);
test('only approved biography facts appear, and the public birthplace abbreviation is preserved', () => {
  const author = byId('founder');
  assert.equal(author.birthDate, '1974-12-20');
  assert.equal(author.nationality.name, 'Portugal');
  assert.equal(author.birthPlace.name, 'Alenquer, Portugal');
  assert.equal(author.homeLocation.name, 'Barcelona, Spain');
  assert.match(translations.pt[0], /Olhal… \(Alenquer\), Portugal/);
  assert.match(translations.pt[0], /20 de dezembro de 1974/);
});
test('biography translations and linked English profile preserve the approved sequence', () => {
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
  const profile = read('benvindo-da-silva/index.html');
  assert.match(profile, /born in Olhal… \(Alenquer\), Portugal.*first learned music with his father.*S\.F\.O\..*Escola de Música Jorge Nascimento/i);
  assert.match(profile, /protect(?:s)? his intellectual property.*AllTrack.*perform(?:ance|ing) rights/);
});

test('official portraits and reciprocal localized profiles use a single Person identity', () => {
  const en = read('benvindo-da-silva/index.html'), pt = read('pt/benvindo-da-silva/index.html');
  const routes = {'en':'benvindo-da-silva/','pt-PT':'pt/benvindo-da-silva/','es':'es/benvindo-da-silva/','fr':'fr/benvindo-da-silva/','x-default':'benvindo-da-silva/'};
  const sitemap = read('sitemap.xml');
  for (const [locale, route] of Object.entries(routes).filter(([l]) => l !== 'x-default')) {
    const page = read(route+'index.html');
    assert.match(page,new RegExp('<html\\b[^>]*\\slang="'+locale+'"(?=\\s|>)'));
    const row = sitemap.split('\n').find(line => line.includes('<loc>'+root+route+'</loc>'));
    assert.ok(row);
    for(const [language, sibling] of Object.entries(routes)){
      const attributes = 'hreflang="'+language+'" href="'+root+sibling+'"';
      assert.ok(page.includes('rel="alternate" '+attributes));
      assert.ok(row.includes('rel="alternate" '+attributes));
      if(locale!==language&&language!=='x-default'){
        assert.ok(page.includes('href="/'+sibling+'" hreflang="'+language+'" lang="'+language+'"'));
      }
    }
    const json = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(json['@type'],'ProfilePage');
    assert.equal(json.mainEntity['@id'],byId('founder')['@id']);
    assert.equal(json.url,root+route);
    assert.equal(json.inLanguage,locale);
    assert.ok(page.includes('rel="canonical" href="'+root+route+'"'));
    assert.ok(page.includes('hreflang="pt-PT" href="'+root+'pt/benvindo-da-silva/"'));
    assert.ok(page.includes('hreflang="en" href="'+root+'benvindo-da-silva/"'));
    assert.ok(page.includes('src="/assets/benvindo-da-silva-portrait.webp"'));
    assert.ok(read('sitemap.xml').includes('<loc>'+root+route+'</loc>'));
    assert.doesNotMatch(page,/noindex|\bArt[eé]s\b/iu);
  }
  assert.match(read(routes.es+'index.html'),/(?:presenta|envi[óo])[^<]{0,80}a (?:grandes )?festivales internacionales/i);
  assert.match(read(routes.fr+'index.html'),/(?:soumet|soumises?|présent[ée][se]*|a soumis)[^<]{0,90}à (?:de grands|des) festivals internationaux/i);
  assert.match(en,/Composer/);
  assert.match(pt,/nasceu a 20 de dezembro de 1974 em Olhal… \(Alenquer\), Portugal.*[Vv]ive em Barcelona, Espanha.*Aprendeu música com o pai.*S\.F\.O\..*Escola de Música Jorge Nascimento/);
  assert.match(pt,/propriedade intelectual.*AllTrack.*direitos de execução pública/);
  assert.ok(pt.indexOf('id="biography"')<pt.indexOf('id="interview"'));
  assert.ok(pt.indexOf('id="interview"')<pt.indexOf('id="history"'));
  assert.match(pt,/<dt><span>Arthur Storch<\/span>/);
  assert.match(html,/id="b6l-founder-profile-link" href="\/benvindo-da-silva\//);
});

test('founder profile uses consistent English metadata and keeps the birthplace abbreviated across languages', () => {
  const page = read('benvindo-da-silva/index.html');
  assert.match(page, /<title>Benvindo Silva \| Composer and founder of STUDIOS B6L<\/title>/);
  assert.match(page, /<h1 id="artist-name"><bdi>Benvindo Silva<\/bdi><\/h1>/);
  assert.match(page, /Benvindo Silva \(Benvindo da Silva\) is a Portuguese composer and producer, founder of STUDIOS B6L/);
  const bio = page.match(/<section class="panel bio founder-longform" id="biography"[\s\S]*?<\/section>/)?.[0];
  assert.ok(bio);
  assert.match(bio, /full name Benvindo Pereira da Silva Ferreira/);
  assert.match(bio, /including through distance learning/);
  assert.match(bio, /href="https:\/\/www\.qobuz\.com\/be-fr\/album\/timeline-banda-6-latinos\/vjk992pit1ifb"/);
  assert.match(bio, /href="https:\/\/classical\.music\.apple\.com\/gb\/album\/6766611695"/);
  const abbreviations = {
    '': 'Olhal…', pt: 'Olhal…', es: 'Olhal…', fr: 'Olhal…', de: 'Olhal…',
    ja: 'オリャル…', zh: '奥利亚尔…', ar: 'أوليال…', ru: 'Олаль…', uk: 'Олял…'
  };
  for (const [locale, shortened] of Object.entries(abbreviations)) {
    const localized = read((locale ? locale + '/' : '') + 'benvindo-da-silva/index.html');
    assert.ok(localized.includes(shortened), 'abbreviated locality on ' + (locale || 'en'));
    assert.doesNotMatch(localized, /\bOlhal[a-z]+\b/i);
    assert.ok(localized.includes('/catalogue.html?lang=' + (locale || 'en') + '#where-to-listen'));
    assert.doesNotMatch(localized, /href="https:\/\/soundcloud\.com\/banda6latinos\/?(?:[?#][^"]*)?"/);
    assert.ok(localized.includes('href="https://www.youtube.com/@banda6latinos"'));
  }
  const person = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).mainEntity;
  assert.equal(person['@id'], root + '#founder');
  assert.deepEqual(person.sameAs, ['https://filmfreeway.com/BenvindoSilva']);
});
