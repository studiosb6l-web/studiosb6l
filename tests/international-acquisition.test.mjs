import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');const copy=JSON.parse(read('config/international-acquisition.json'));
test('all ten existing locale pages expose platform copy and free registration without JavaScript',()=>{assert.equal(Object.keys(copy).length,10);for(const [lang,c]of Object.entries(copy)){const html=read(lang+'.html');assert.ok(html.includes('<h1>'+c[1]+'</h1>'),lang);assert.ok(html.includes(c[3]),lang);assert.ok(html.includes('tipo=visitor&amp;lang='+lang+'#registration-panel'),lang);assert.ok(html.includes('https://www.studiosb6l.com/'+lang+'.html'));assert.equal((html.match(/id="b6l-visitor-entry"/g)||[]).length,1);assert.ok(html.includes('id="works"'),lang);}});
test('an explicit locale URL wins over a saved language',()=>{const source=read('assets/language-navigation.js'),prefix=source.slice(0,source.indexOf('const localizedHome'));for(const lang of Object.keys(copy)){const stored={};const value=vm.runInNewContext(prefix+'return lang;})();',{URLSearchParams,location:{search:'',pathname:'/'+lang+'.html'},localStorage:{getItem:()=> 'en',setItem:(k,v)=>stored[k]=v}});assert.equal(value,lang);assert.equal(stored['b6l-language'],lang);}});
test('studio leads, visitor registration is available, and acquisition scripts do not track',()=>{
 const html=read('index.html');const studio=html.indexOf('id="b6l-studio-promo"'),visitor=html.indexOf('id="b6l-hero-visitor"');
 assert.ok(studio>=0&&studio<visitor);
 assert.ok(html.includes('href="/conta/?tipo=visitor#registration-panel"'));
 const js=read('assets/international-acquisition.js');new vm.Script(js);
 assert.equal(/fetch\(|sendBeacon|localStorage/.test(js),false);new vm.Script(read('assets/network-positioning.js'));
});
test('obsolete URLs retain a user-visible route to their canonical destination',()=>{for(const [p,target]of [['education/index.html','/educacao/'],['sets/index.html','/catalogue.html#catalogue']]){const html=read(p);assert.ok(html.includes('noindex,follow'));assert.ok(html.includes('url='+target));assert.ok(html.includes('href="'+target+'"'));}});

test('locale links keep their destination language both on render and on click',()=>{
 const events={},context={URL,URLSearchParams,location:{pathname:'/pt.html',search:'',origin:'https://www.studiosb6l.com'},localStorage:{getItem:()=> 'pt',setItem(){}},window:{addEventListener(){}},document:{getElementById:()=>null,readyState:"complete",querySelector:()=>({}),querySelectorAll:()=>anchors,addEventListener:(type,fn)=>{events[type]=fn;}}};
 const anchors=['ja','zh','en'].map(lang=>({href:'https://www.studiosb6l.com/'+lang+'.html',target:'',hasAttribute:()=>false}));
 vm.runInNewContext(read('assets/language-navigation.js'),context);events.DOMContentLoaded();
 for(const a of anchors){const expected=a.href.match(/\/(ja|zh|en)\.html/)[1];assert.equal(new URL(a.href).searchParams.get('lang'),expected);events.click({target:{closest:()=>a},defaultPrevented:false});const u=new URL(a.href);assert.equal(u.pathname,'/'+expected+'.html');assert.equal(u.searchParams.get('lang'),expected);}
});
