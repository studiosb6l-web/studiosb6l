import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../assets/country-language.js',import.meta.url),'utf8');
const storage=(values={})=>({getItem:k=>values[k]??null,setItem:(k,v)=>{values[k]=v}});
async function run(href,{manual,cache,response={language:'fr'},fail=false}={}){
  const calls=[],moves=[],session=storage(cache?{'b6l-country-language-v1':cache}:{});
  vm.runInNewContext(source,{
    URL,AbortController,setTimeout:()=>1,clearTimeout:()=>{},
    location:{href,pathname:new URL(href).pathname,replace:u=>moves.push(u)},
    localStorage:storage(manual?{'b6l-language-manual':manual}:{}),sessionStorage:session,
    fetch:async (url,options)=>{calls.push({url,options});if(fail)throw Error('offline');return {ok:true,json:async()=>response}}
  });
  await new Promise(resolve=>setImmediate(resolve));
  return {calls,moves,session};
}
test('explicit language and non-opted-in pages never request location',async()=>{
  for(const url of ['https://www.studiosb6l.com/?lang=pt#x','https://www.studiosb6l.com/pt.html','https://www.studiosb6l.com/conta/']){
    const r=await run(url);assert.equal(r.calls.length,0);assert.equal(r.moves.length,0);
  }
});
test('manual preference outranks country and preserves query and anchor',async()=>{
  const r=await run('https://www.studiosb6l.com/catalogue.html?view=wide#works',{manual:'uk',cache:'fr'});
  assert.equal(r.calls.length,0);assert.equal(r.moves[0],'https://www.studiosb6l.com/catalogue.html?view=wide&lang=uk#works');
});
test('country is session-only and requests no credentials or referrer',async()=>{
  const r=await run('https://www.studiosb6l.com/label/#demo');
  assert.equal(r.calls.length,1);assert.equal(r.calls[0].options.credentials,'omit');
  assert.equal(r.calls[0].options.referrerPolicy,'no-referrer');
  assert.equal(r.moves[0],'https://www.studiosb6l.com/label/?lang=fr#demo');
  assert.equal(r.session.getItem('b6l-country-language-v1'),'fr');
});
test('cached suggestion avoids a network request; failure safely leaves page unchanged',async()=>{
  const cached=await run('https://www.studiosb6l.com/',{cache:'ja'});
  assert.equal(cached.calls.length,0);assert.equal(cached.moves[0],'https://www.studiosb6l.com/?lang=ja');
  const failed=await run('https://www.studiosb6l.com/',{fail:true});assert.equal(failed.moves.length,0);
  const unknown=await run('https://www.studiosb6l.com/',{response:{language:'xx'}});assert.equal(unknown.moves.length,0);
});
