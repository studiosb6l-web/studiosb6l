import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../connect.html', import.meta.url), 'utf8');

test('Connect has ten complete languages for the same professional categories and enquiry fields', () => {
  const cat = JSON.parse(source.match(/const cats=(\[.*?\]);const labels=/s)[1]);
  const copy = JSON.parse(source.match(/const labels=(\{.*?\});const langs=/s)[1]);
  assert.deepEqual(Object.keys(copy), ['en','pt','es','fr','de','ja','zh','ar','ru','uk']);
  assert.ok(Object.entries(copy).every(([lang, strings]) => strings.length === 12 &&
    strings.every(Boolean) && source.includes('value="' + lang + '"')));
  assert.deepEqual(cat.map(category => category[0]), [
    'artists','promoters','theatres','film','producers','brands','agencies','investors'
  ]);
  assert.ok(cat.every(category => category.length === 11 && category.every(Boolean)));
  assert.match(source, /selected=document.getElementById\('category'\).value;render\(\);const next=new URL\(location.href\);next.searchParams.set\('lang',lang.value\)/);
  assert.match(source, /mailto:studiosb6l@gmail\.com\?subject=/);
});
