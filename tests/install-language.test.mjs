import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const markup=readFileSync('instalar.html','utf8');
const js=readFileSync('assets/install-language.js','utf8');
const locales=['pt','en','es','fr','de','ja','zh','ar','ru','uk'];
function mock(lang, saved='') {
 const fields=[...markup.matchAll(/data-install-copy="([^"]+)"/g)].map(([,key])=>({dataset:{installCopy:key}}));
 const event={};
 const by=new Map();
 const document={
  documentElement:{},
  querySelector:()=>({}),
  querySelectorAll:()=>fields,
  getElementById:id=>{
   if(!by.has(id))by.set(id,{dataset:{},setAttribute(){},scrollIntoView(){},focus(){},addEventListener(type,action){event[id+':'+type]=action}});
   return by.get(id);
  }
 };
 const history={replaceState(...args){history.url=args[2]}};
 const location=new URL('https://www.studiosb6l.com/instalar.html'+(lang?'?lang='+lang:''));
 const localStorage={getItem:()=>saved,setItem(k,v){saved=v}};
 const navigator={clipboard:{writeText(s){navigator.clipboard.link=s}},serviceWorker:{register(s){navigator.serviceWorker.script=s;return Promise.resolve()}}};
 runInNewContext(js,{document,navigator,localStorage,location,history,URL,addEventListener:(name,fn)=>{event[name]=fn}});
 return { fields, document, by, event, history, navigator, saved:()=>saved };
}

test('ten language choices cover copy, direction, platform help, and home links', () => {
 for (const lang of locales) {
  assert.ok(markup.includes('value="'+lang+'"'));
  const flow=mock(lang);
  const text=flow.fields.map(el=>el.textContent);
  assert.ok(text.every(Boolean),lang);
  assert.ok(text.some(value=>value.includes('Safari')),lang);
  assert.ok(text.some(value=>value.includes('Chrome')),lang);
  assert.equal(flow.document.documentElement.lang,lang==='zh'?'zh-Hans':lang);
  assert.equal(flow.document.documentElement.dir,lang==='ar'?'rtl':'ltr');
  assert.equal(flow.by.get('home-link').href,'https://www.studiosb6l.com/?lang='+lang);
  assert.equal(flow.navigator.serviceWorker.script,'/service-worker.js');
 }
});

test('changing language preserves the route; share and install behaviors remain active', async () => {
 const flow=mock('','ja');
 assert.equal(flow.document.documentElement.lang,'ja');
 flow.event['language:change']({currentTarget:{value:'ar'}});
 assert.equal(flow.saved(),'ar');
 assert.equal(flow.history.url.pathname,'/instalar.html');
 assert.equal(flow.history.url.search,'?lang=ar');
 await flow.by.get('share').onclick();
 assert.equal(flow.navigator.clipboard.link,'https://www.studiosb6l.com/instalar.html?lang=ar');
 assert.ok(flow.by.get('share-status').textContent);
 let opened=0;
 flow.event.beforeinstallprompt({preventDefault(){},prompt(){opened++},userChoice:Promise.resolve()});
 await flow.by.get('installBtn').onclick();
 await flow.by.get('installBtn').onclick();
 assert.equal(opened,1);
});
