import test from 'node:test';
import assert from 'node:assert/strict';
import { localeForCountry, publicLocaleResponse } from '../cloudflare/public-country-locale.mjs';
test('uses country, with supported browser preference only in multilingual countries',()=>{
  for (const [country, lang] of [['ES','es'],['JP','ja'],['BR','pt'],['DE','de'],['UA','uk'],['IN','en'],['XX','en'],[undefined,'en']])
    assert.equal(localeForCountry(country,'en-US'),lang);
  assert.equal(localeForCountry('CA','en;q=0.2,fr-CA;q=0.9'),'fr');
  assert.equal(localeForCountry('CH','it-CH'),'en');
});
test('returns only language and no credentials, and restricts origins and method',async()=>{
  const make=(method,origin)=>{
    const req=new Request('https://studiosb6l-artists-api.studiosb6l.workers.dev/api/public/locale',{method,headers:{Origin:origin}});
    Object.defineProperty(req,'cf',{value:{country:'ES',city:'Private',postalCode:'Private'}});
    return req;
  };
  const website='https://www.studiosb6l.com';
  const response=publicLocaleResponse(make('GET',website));
  assert.deepEqual(await response.json(),{language:'es'});
  assert.equal(response.headers.get('Access-Control-Allow-Origin'),website);
  assert.equal(response.headers.has('Access-Control-Allow-Credentials'),false);
  assert.match(response.headers.get('Cache-Control'),/no-store/);
  assert.equal(publicLocaleResponse(make('GET','https://invalid.example')).status,403);
  assert.equal(publicLocaleResponse(make('POST',website)).status,405);
});
