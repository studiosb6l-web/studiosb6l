import {readFileSync as file} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const origin='https://www.studiosb6l.com';
const paths=Object.fromEntries(['en','pt','es','fr','de','ja','zh','ar','ru','uk'].map(k=>[k==='zh'?'zh-Hans':k,(k==='en'?'':'/'+k)+'/mesa-de-stems/']));
const read=p=>file(new URL('../'+p,import.meta.url),'utf8');

test('each public variant is static, indexable, reciprocal and shareable; free button stays shut',()=>{
 const sitemap=read('sitemap.xml');
 for(const [lang,p] of Object.entries(paths)){
  const html=read(p.slice(1)+'index.html');
  assert.ok(html.includes('<html lang="'+lang+'"'));
  assert.ok(html.includes('rel="canonical" href="'+origin+p+'"'));
  assert.ok(html.includes('property="og:url" content="'+origin+p+'"'));
  assert.ok(html.includes('summary_large_image'));
  assert.ok(html.includes('/assets/studio-previews/mesa-social.jpg'));
  assert.match(html,/id="mesa-trial-cta" disabled /);
  assert.doesNotMatch(html,/trial\/|mesa-ensaio|noindex/);
  const fragment=sitemap.split('\n').find(line=>line.includes('<loc>'+origin+p+'</loc>'));
  assert.ok(fragment);
  for(const [h,q] of [...Object.entries(paths),['x-default',paths.en]]){
   const alt='rel="alternate" hreflang="'+h+'" href="'+origin+q+'"';
   assert.ok(html.includes(alt));assert.ok(fragment.includes(alt));
  }
 }
 assert.ok(read('index.html').includes('id="mesa-home-card"'));
 const jpg=file(new URL('../assets/studio-previews/mesa-social.jpg',import.meta.url));
 assert.deepEqual([...jpg.subarray(0,3)],[255,216,255]);
});

function tracker({consent,path=paths.pt,search='',hash='',host=origin}){
 const source=read('assets/analytics-consent.js');
 const location={origin:host,pathname:path,search,hash};
 const scripts=[];
 const callbacks={};
 const window={};
 const document={documentElement:{lang:'pt'},readyState:'loading',getElementById:()=>null,
  createElement:()=>({addEventListener(){},appendChild(){},style:{}}),
  head:{appendChild:x=>scripts.push(x)},body:{appendChild(){}},
  addEventListener:(event,fn)=>callbacks[event]=fn};
 vm.runInNewContext(source,{URL,URLSearchParams,Date,window,location,document,
    history:{replaceState:(_,state,destination)=>{assert.equal(destination,path);location.search='';location.hash='';}},
    localStorage:{getItem:()=>consent}});
 if(consent) callbacks.DOMContentLoaded();
 return {scriptCount:scripts.length,events:JSON.parse(JSON.stringify(window.dataLayer||[])),location,click:callbacks.click,window};
}
test('consent off, private and staging routes never start analytics',()=>{
 assert.equal(tracker({consent:'no'}).scriptCount,0);
 assert.equal(tracker({consent:null}).scriptCount,0);
 assert.equal(tracker({consent:'yes',path:'/conta/'}).scriptCount,0);
 assert.equal(tracker({consent:'yes',host:'https://staging.example'}).scriptCount,0);
});
test('Mesa traffic uses only consented, fixed fields; strips raw verification-like values',()=>{
 const data=tracker({consent:'yes',search:'?utm_source=newsletter&utm_medium=email&utm_campaign=mesa_teste_gratuito&email=qa%40example.invalid&code=private-123',hash:'#private-456'});
 assert.equal(data.scriptCount,1);
 assert.equal(data.location.search,'');assert.equal(data.location.hash,'');
 const event=data.events.find(x=>x[0]==='event'&&x[1]==='mesa_landing_view');
 assert.equal(event[2].campaign_source,'newsletter');
 assert.equal(event[2].campaign_medium,'email');
 assert.equal(event[2].page_location,origin+paths.pt);
 assert.doesNotMatch(JSON.stringify(data.events),/qa@|example.invalid|private-123|private-456|\butm_/);
 const unknown=tracker({consent:'yes',search:'?utm_source=private-123&utm_medium=email&utm_campaign=mesa_teste_gratuito'});
 assert.doesNotMatch(JSON.stringify(unknown.events),/private-123|campaign_source/);
 const dup=tracker({consent:'yes',search:'?utm_source=newsletter&utm_source=tiktok&utm_medium=email&utm_campaign=mesa_teste_gratuito'});
 assert.doesNotMatch(JSON.stringify(dup.events),/campaign_source/);
});
test('homepage card sends a fixed, consented click event, not its href',()=>{
 const data=tracker({consent:'yes',path:'/'});
 data.click({target:{closest:()=>({id:'mesa-home-card',href:origin+paths.pt+'?code=private-123'})}});
 const result=JSON.parse(JSON.stringify(data.window.dataLayer)).find(x=>x[1]==='mesa_home_card_click');
 assert.equal(result[2].entry_point,'homepage');
 assert.doesNotMatch(JSON.stringify(result),/private-123/);
});
