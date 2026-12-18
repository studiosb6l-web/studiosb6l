import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const program=read('assets/opportunities-page-language.js');
const taxonomyScope={ window:{}, document:{documentElement:{lang:'en'}} };
runInNewContext(read('assets/discovery-roles.js'),taxonomyScope);
const taxonomy=taxonomyScope.window.b6lDiscovery;
const languages=['pt','en','es','fr','de','ja','zh','ar','ru','uk'];
const values=['','procura-trabalho','contratacao','ensino','audicao','atuacao','producao','danca','bolsa','concurso'];

function run({query='',pathname='/oportunidades/',saved}={}) {
  const elements=new Map();
  const element=key=>{
    if(!elements.has(key))elements.set(key,{textContent:'',parentElement:{firstChild:{textContent:''}}});
    return elements.get(key);
  };
  element('filter-category').options=values.map(value=>({value,textContent:''}));
  const document={documentElement:{},getElementById:element,querySelector:element};
  const window={};
  runInNewContext(program,{document,window,URLSearchParams,location:{search:query,pathname},localStorage:{getItem:()=>saved}});
  return {document,element,state:window.b6lOpportunityPage};
}

test('ten locales show the same category keys and meaningful distinct interface text',()=>{
  const titles=new Set();
  for(const lang of languages){
    const {document,element,state}=run({query:'?lang='+lang+'&q=violin'});
    assert.equal(state.lang,lang);
    assert.equal(document.documentElement.lang,lang==='zh'?'zh-Hans':lang);
    assert.equal(document.documentElement.dir,lang==='ar'?'rtl':'ltr');
    const heading=element('.hero h1').textContent;
    assert.ok(heading&&state.empty&&state.payment.royalties&&state.pro,lang);
    assert.ok(!titles.has(heading),lang);
    titles.add(heading);
    assert.deepEqual(element('filter-category').options.map(o=>o.value),values);
    assert.ok(element('filter-category').options.every(o=>o.textContent),lang);
    assert.ok(element('filter-country').placeholder,lang);
    if(['ja','zh','ar','ru','uk'].includes(lang)){
      assert.equal(state.filters.length,4,lang);
      assert.deepEqual(Object.keys(state.roles),Object.keys(taxonomy.roles),lang);
      assert.deepEqual(Object.keys(state.instruments),Object.keys(taxonomy.instruments),lang);
      assert.ok(Object.values(state.roles).every(Boolean)&&Object.values(state.instruments).every(Boolean),lang);
    }
  }
});

test('direct links override remembered preference and invalid values are ignored',()=>{
  assert.equal(run().state.lang,'en');
  assert.equal(run({saved:'uk'}).state.lang,'uk');
  assert.equal(run({pathname:'/oportunidades/pt/',saved:'uk'}).state.lang,'pt');
  assert.equal(run({pathname:'/oportunidades/pt/',saved:'uk',query:'?lang=ja'}).state.lang,'ja');
  assert.equal(run({saved:'invalid',query:'?lang=__proto__'}).state.lang,'en');
});

test('both canonical documents load locale copy before shared discovery and inline filters',()=>{
  for(const path of ['oportunidades/index.html','oportunidades/pt/index.html']){
    const html=read(path);
    assert.match(html,/<script src="\/assets\/opportunities-page-language\.js\?v=1"><\/script><script src="\/assets\/discovery-roles\.js\?v=1"><\/script>/);
    assert.match(html,/<input id="filter-keyword" type="search"/);
    assert.match(html,/id="filter-profession"/);
    assert.match(html,/id="filter-instrument"/);
    assert.match(html,/id="filter-locality"/);
    assert.match(html,/new Intl\.DateTimeFormat\(document\.documentElement\.lang/);
    assert.match(html,/window\.b6lDiscovery/);
  }
});
