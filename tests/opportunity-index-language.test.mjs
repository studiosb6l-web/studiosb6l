import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {renderDirectory,renderOffer} from '../scripts/render-opportunity-permalinks.mjs';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {LEGACY_APPLICATION} from '../cloudflare/vocalist-opportunities.mjs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const program=read('assets/opportunity-index-language.js');
const html=read('oportunidades/ofertas/index.html');
const locales=['pt','en','es','fr','de','ja','zh','ar','ru','uk'];

function testPage({query='',saved}={}){
 const storage={getItem:()=>saved,setItem(_key,value){this.saved=value}};
 const node=()=>({setAttribute(key,value){this[key]=value},addEventListener(key,fn){this[key]=fn},querySelector:element});
 const elements=new Map();
 function element(key){
  if(!elements.has(key))elements.set(key,node());
  return elements.get(key);
 }
 const document={documentElement:{},getElementById:element,querySelector:element};
 const location=new URL('https://www.studiosb6l.com/oportunidades/ofertas/'+query);
 const history={replaceState(_state,_title,url){this.next=url}};
 runInNewContext(program,{document,URL,URLSearchParams,location,history,localStorage:storage});
 return {document,element,picker:element('b6l-directory-lang'),storage,history};
}

test('published directory and generator output agree without altering listing row contents',()=>{
 const rows=/<ul lang="pt" dir="ltr">([\s\S]*?)<\/ul>/.exec(html)[1];
 assert.equal(html,renderDirectory(rows));
 assert.match(html,/<link rel="canonical" href="https:\/\/www\.studiosb6l\.com\/oportunidades\/ofertas\/">/);
 assert.match(html,/<script src="\/assets\/opportunity-permalink\.js" defer><\/script>/);
 assert.match(html,/<script src="\/assets\/opportunity-index-language\.js\?v=2" defer><\/script>/);
 assert.deepEqual([...html.matchAll(/<option value="([^"]+)"/g)].map(([,value])=>value),locales);
 assert.ok([...rows.matchAll(/data-opportunity-expiry="[^"]+" data-opportunity-index/g)].length>100);
 const offer=renderOffer({title:'Example',slug:'example',expires:'2027-01-01T12:00:00Z',cta:ACCOUNT_ORIGIN+LEGACY_APPLICATION+'?lang=pt&id=example'});
 assert.doesNotMatch(offer,/opportunity-index-language|data-offer-directory-nav|<select/);
 assert.match(offer,/data-opportunity-active/);
});

test('ten locales share the directory shell while preserving category routes and document language',()=>{
 const titles=new Set();
 for(const lang of locales){
  const {document,element,picker}=testPage({query:'?lang='+lang});
  assert.equal(picker.value,lang);
  assert.equal(document.documentElement.lang,lang==='zh'?'zh-Hans':lang);
  assert.equal(document.documentElement.dir,lang==='ar'?'rtl':'ltr');
  assert.equal(element('[data-offer-category]').href,lang==='pt'?'/oportunidades/musica/pt/':'/oportunidades/musica/?lang='+lang);
  const title=element('[data-offer-title]').textContent;
  assert.ok(title&&!titles.has(title),lang);
  titles.add(title);
  assert.ok(element('[data-offer-guidance]').textContent,lang);
  assert.ok(element('[data-offer-source-language]').textContent,lang);
  assert.equal(element('[data-offer-source-language]').hidden,lang==='pt');
  assert.ok(picker['aria-label'],lang);
 }
});

test('explicit locale beats preference, defaults to Portuguese, and changes preserve query and hash',()=>{
 assert.equal(testPage().picker.value,'pt');
 assert.equal(testPage({query:'?lang=constructor',saved:'ja'}).picker.value,'ja');
 const {picker,document,storage,history}=testPage({query:'?q=piano&lang=ar#list',saved:'uk'});
 assert.equal(picker.value,'ar');
 picker.value='fr';
 picker.change();
 assert.equal(document.documentElement.dir,'ltr');
 assert.equal(document.documentElement.lang,'fr');
 assert.equal(history.next.href,'https://www.studiosb6l.com/oportunidades/ofertas/?q=piano&lang=fr#list');
 assert.equal(storage.saved,'fr');
});

test('verified external applications are described without implying a universal subscription requirement',()=>{
 const pt=testPage().element('[data-offer-guidance]').textContent;
 const en=testPage({query:'?lang=en'}).element('[data-offer-guidance]').textContent;
 assert.match(pt,/Quando a fonte direta estiver verificada, podes candidatar-te junto da entidade responsável sem pagar à STUDIOSB6L/);
 assert.match(en,/Where a direct source has been verified, apply with the organiser without paying STUDIOSB6L/);
 assert.doesNotMatch(html,/A candidatura oficial é reservada aos subscritores/);
});
