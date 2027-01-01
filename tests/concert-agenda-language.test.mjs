import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const asset=read('assets/ticket-agenda/agenda.js'),page=read('concertos/index.html');
function inspect(search='',saved=null){
  const ctx={URLSearchParams,location:{search},document:{getElementById:()=>true},
    localStorage:{getItem:()=>saved}};
  const prefix=asset.slice(asset.indexOf('const qs'),asset.indexOf('const text='));
  runInNewContext(prefix+';globalThis.result={supported,x,selected:l,copy:t}',ctx);
  return ctx.result;
}
test('canonical agenda loads the ticket filters, official sellers and language controls',()=>{
  assert.match(page,/rel="canonical" href="https:\/\/www\.studiosb6l\.com\/concertos\/"/);
  assert.match(page,/defer src="\/assets\/ticket-agenda\/agenda\.js"/);
  for(const id of ['ticket-language','ticket-country','ticket-city','ticket-genre','ticket-month','ticket-query','ticket-results'])
    assert.ok(page.includes('id="'+id+'"'),id);
  for(const host of ['www.fnacspectacles.com','www.elcorteingles.es']) {
    // Official destinations are encoded in the affiliate URLs.
    assert.ok(page.includes(encodeURIComponent('https://'+host+'/').slice(0,-3)) ||
      page.includes(host==='www.elcorteingles.es'?'www.elcorteingles.es':'www.fnacspectacles.com'),host);
  }
});
test('agenda language choices, localized copy and English fallback remain consistent',()=>{
  const base=inspect();
  assert.deepEqual(Array.from(base.supported),['en','es','pt','fr','de','ja','zh','ar','ru','uk']);
  assert.equal(base.selected,'en');
  for(const lang of base.supported){
    const state=inspect('?lang='+lang,'uk');
    assert.equal(state.selected,lang);
    assert.equal(state.copy.length,33);
    assert.ok(state.copy.every(Boolean));
  }
  assert.equal(inspect('?lang=unknown','pt').selected,'pt');
  assert.equal(new Set(Array.from(base.supported,lang=>inspect('?lang='+lang).copy[0])).size,10);
  assert.equal(inspect('?lang=unknown').copy[0],base.copy[0]);
});
