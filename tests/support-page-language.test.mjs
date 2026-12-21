import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../support.html',import.meta.url),'utf8');
const program=html.match(/<script>(const cardPaymentText=[\s\S]+?)<\/script>/)[1];
const locales=['en','pt','es','fr','de','ja','zh','ar','ru','uk'];

function run({query='',saved}={}) {
  const root={};
  const elements=new Map();
  const element=key=>{
    if(!elements.has(key))elements.set(key,{textContent:'',dataset:{},setAttribute(name,value){this[name]=value;},addEventListener(name,fn){this[name]=fn;}});
    return elements.get(key);
  };
  const makeList=(selector,attribute,key,pattern)=>{
    const entries=[...html.matchAll(pattern)].map(([,value])=>{
      const node=element(attribute+value);
      node.dataset[key]=value;
      return node;
    });
    elements.set(selector,entries);
  };
  makeList('[data-k]','k-','k',/ data-k="([^"]+)"/g);
  makeList('[data-tier]','tier-','tier',/ data-tier="([^"]+)"/g);
  makeList('[data-card-payment]','card-','cardPayment',/ data-card-payment="([^"]+)"/g);
  makeList('[data-corporate-card-payment]','corp-card-','corporateCardPayment',/ data-corporate-card-payment="([^"]+)"/g);
  makeList('[data-support-section]','section-','supportSection',/ data-support-section="([^"]+)"/g);
  const document={documentElement:root,getElementById:element,querySelector:element,querySelectorAll:element};
  runInNewContext(program,{document,URLSearchParams,window:{location:{search:query}},localStorage:{getItem:()=>saved}});
  return {root,element,select:element('lang')};
}

test('ten locales fill every support section, tier, disclaimer and payment action',()=>{
  const selector=html.match(/<select id="lang"[\s\S]+?<\/select>/)[0];
  assert.deepEqual([...selector.matchAll(/<option value="([^"]+)"/g)].map(([,locale])=>locale),locales);
  const headings=new Set();
  for(const locale of locales){
    const {root,element,select}=run({query:'?lang='+locale});
    assert.equal(select.value,locale);
    assert.ok(select['aria-label'],locale);
    assert.equal(root.lang,locale==='zh'?'zh-Hans':locale);
    assert.equal(root.dir,locale==='ar'?'rtl':'ltr');
    for(const group of ['[data-k]','[data-tier]','[data-card-payment]','[data-corporate-card-payment]','[data-support-section]']){
      assert.ok(element(group).length>0,group);
      assert.ok(element(group).every(node=>node.textContent),locale+group);
    }
    const heading=element('k-title').textContent;
    assert.ok(!headings.has(heading),locale);
    headings.add(heading);
    assert.match(element('k-from2').textContent,/2/);
    assert.match(element('k-from50').textContent,/50/);
    assert.match(element('k-paypalNote').textContent,/1[ . ,]*000/);
    assert.match(element('[data-corporate-receipt]').textContent,/PayPal.*Payhip/);
    assert.match(element('corp-card-description').textContent,/Come What May.*WAV/);
    assert.ok(element('donation-impact').textContent,locale);
    assert.match(element('card-description').textContent,/Come What May.*Payhip/);
    assert.match(element('corp-card-description').textContent,/Come What May.*WAV.*Payhip/);
    if(locale==='pt')assert.match(element('card-description').textContent,/Antes de pagar, confirma o total e remove/);
  }
});

test('same controls update in place; query takes precedence and invalid languages fall back',()=>{
  const {root,element,select}=run({query:'?lang=ar',saved:'ru'});
  assert.equal(select.value,'ar');
  const old=element('k-title').textContent;
  select.value='ja';
  select.change();
  assert.equal(root.lang,'ja');
  assert.equal(root.dir,'ltr');
  assert.notEqual(element('k-title').textContent,old);
  assert.equal(run({query:'?lang=invalid',saved:'ru'}).select.value,'ru');
  assert.equal(run({query:'?lang=constructor',saved:'__proto__'}).select.value,'en');
});

test('existing PayPal and Payhip links, public site canonical and visible tier amounts are preserved',()=>{
  assert.deepEqual([...html.matchAll(/href="(https:\/\/(?:www\.paypal\.me|payhip\.com)\/[^"]+)"/g)].map(([,url])=>url),[
    'https://www.paypal.me/BANDA6LATINOS/2EUR','https://www.paypal.me/BANDA6LATINOS','https://payhip.com/b/xUOGa',
    'https://www.paypal.me/BANDA6LATINOS/50EUR','https://www.paypal.me/BANDA6LATINOS/250EUR','https://www.paypal.me/BANDA6LATINOS/500EUR','https://www.paypal.me/BANDA6LATINOS/1000EUR','https://payhip.com/b/3xjco'
  ]);
  assert.match(html,/<link rel="canonical" href="https:\/\/www\.studiosb6l\.com\/support\.html">/);
  for(const amount of ['50','250','500','1.000'])assert.ok(html.includes('>'+amount+' €'));
});
