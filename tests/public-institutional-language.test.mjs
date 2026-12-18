import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const binding = readFileSync(new URL('../assets/public-institutional-language.js', import.meta.url), 'utf8');
const languages = ['pt','en','es','fr','de','ja','zh','ar','ru','uk'];
const helpTitles = ['Centro de ajuda','Help centre','Centro de ayuda','Centre d’aide','Hilfezentrum','ヘルプセンター','帮助中心','مركز المساعدة','Центр поддержки','Центр підтримки'];
const support = 'https://studiosb6l-artists-api.studiosb6l.workers.dev/ajuda/';

function render(href,page,saved) {
  const storage = new Map(saved ? [['b6l-language-manual',saved]] : []);
  const options = [], listeners = {}, routes = {};
  const links = [support, 'https://www.studiosb6l.com/conta/','https://www.studiosb6l.com/'].map(href=>({href}));
  const text = Array.from({length:page==='theatre'?28:7}, (_,i)=>({dataset:{publicCopy:String(i)}}));
  const picker = {append:option=>options.push(option),addEventListener:(name,cb)=>{listeners[name]=cb},hidden:true};
  const document = {
    body:{dataset:{publicInstitution:page}},documentElement:{},createElement:()=>({}),
    querySelector:()=>null,getElementById:()=>picker,querySelectorAll:selector=>selector==='[data-public-copy]'?text:links,
  };
  const location = {href,replace:href=>{routes.replacement=href},assign:href=>{routes.assignment=href}};
  runInNewContext(binding,{URL,location,document,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}});
  return {document,options,links,text,picker,listeners,routes,storage};
}

test('the public help shell has the ten locales and does not change help/account destinations',()=>{
  for (const [i,lang] of languages.entries()) {
    const r = render(`https://www.studiosb6l.com/ajuda/?lang=${lang}&view=mobile#help`,'help','en');
    assert.equal(r.document.title, helpTitles[i]+' | STUDIOSB6L');
    assert.equal(r.document.documentElement.lang, lang==='zh'?'zh-Hans':lang);
    assert.equal(r.document.documentElement.dir, lang==='ar'?'rtl':'ltr');
    assert.equal(r.picker.value,lang);
    assert.equal(r.picker.hidden,false);
    assert.deepEqual(r.options.map(option=>option.value),languages);
    assert.ok(r.text.every(node=>node.textContent.length>0));
    assert.equal(r.links[0].href,support+'?lang='+lang);
    assert.equal(r.links[1].href,'https://www.studiosb6l.com/conta/?lang='+lang+'&view=mobile');
    assert.equal(r.links[2].href,'https://www.studiosb6l.com/?lang='+lang+'&view=mobile');
    r.picker.value='ja';
    r.listeners.change();
    assert.equal(r.routes.assignment,'https://www.studiosb6l.com/ajuda/?lang=ja&view=mobile#help');
    assert.equal(r.storage.get('b6l-language-manual'),'ja');
  }
});

test('the legacy playlist root preserves locale, query parameters, and requested catalogue anchor',()=>{
  for (const lang of languages) {
    const r = render(`https://www.studiosb6l.com/sets/?lang=${lang}&from=bookmark#playlists`,'sets','en');
    assert.equal(r.routes.replacement,`https://www.studiosb6l.com/catalogue.html?lang=${lang}&from=bookmark#playlists`);
  }
  assert.equal(render('https://www.studiosb6l.com/sets/?lang=zh-Hans','sets').routes.replacement,'https://www.studiosb6l.com/catalogue.html?lang=zh#catalogue');
  assert.equal(render('https://www.studiosb6l.com/sets/','sets','uk').routes.replacement,'https://www.studiosb6l.com/catalogue.html?lang=uk#catalogue');
});

test('the fallback remains a working static link, and support does not change origin',()=>{
  const sets = readFileSync(new URL('../sets/index.html',import.meta.url),'utf8');
  assert.match(sets,/<noscript><meta http-equiv="refresh" content="0;url=\/catalogue\.html#catalogue"><\/noscript>/);
  assert.match(sets,/<a href="\/catalogue\.html#catalogue">/);
  const help = readFileSync(new URL('../ajuda/index.html',import.meta.url),'utf8');
  assert.ok(help.includes(support));
  assert.ok(help.includes('mailto:studiosb6l@gmail.com'));
});

test('theatre and cinema renders every role, condition and footer label across ten locales',()=>{
  const titles = ['Teatro e cinema','Theatre & Cinema','Teatro y cine','Théâtre et cinéma','Theater und Film','演劇と映画','戏剧与电影','المسرح والسينما','Театр и кино','Театр і кіно'];
  for (const [i,lang] of languages.entries()) {
    const r = render('https://www.studiosb6l.com/theatre-cinema/?lang='+lang,'theatre');
    assert.equal(r.document.title,titles[i]+' | STUDIOSB6L');
    assert.equal(r.text[4].textContent,titles[i]);
    assert.ok(r.text.every(node=>typeof node.textContent==='string'&&node.textContent.trim().length>0));
  }
  const html = readFileSync(new URL('../theatre-cinema/index.html',import.meta.url),'utf8');
  for (const role of ['actor','director','venue','company']) assert.ok(html.includes('href="/conta/?area='+role+'"'));
  assert.deepEqual([...html.matchAll(/data-public-copy="(\d+)"/g)].map(match=>Number(match[1])),Array.from({length:27},(_,i)=>i+1));
});
