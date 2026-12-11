import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const routes = new Map([
  ['index.html', 'Official social channels'],
  ['en.html', 'Official social channels'],
  ['pt.html', 'Redes sociais oficiais'],
  ['es.html', 'Redes sociales oficiales'],
  ['fr.html', 'Réseaux sociaux officiels'],
  ['de.html', 'Offizielle Social-Media-Kanäle'],
  ['ja.html', '公式SNS'],
  ['zh.html', '官方社交媒体'],
  ['ar.html', 'حسابات التواصل الاجتماعي الرسمية'],
  ['ru.html', 'Официальные соцсети'],
  ['uk.html', 'Офіційні соцмережі'],
]);
const links = [
  'https://www.facebook.com/122131898103307187',
  'https://www.facebook.com/122126236976691124',
  'https://www.tiktok.com/@banda6latinos',
  'https://www.youtube.com/@banda6latinos',
  'https://www.linkedin.com/in/banda-6-latinos-2726b03ab/',
];

for (const [file, heading] of routes) {
  test(file + ' links five verified official social profiles once', () => {
    const html = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    assert.equal(html.split('id="b6l-official-socials"').length, 2);
    const nav = html.match(/<nav class="b6l-official-socials"[\s\S]*?<\/nav>/)?.[0];
    assert.ok(nav);
    assert.ok(nav.includes('aria-labelledby="b6l-official-socials-title"'));
    assert.ok(nav.includes('>' + heading + '</h2>'));
    assert.deepEqual([...nav.matchAll(/href="([^"]+)"/g)].map(m => m[1]), links);
  });
}
