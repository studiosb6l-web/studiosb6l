import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { execFileSync } from 'node:child_process';
const root=new URL('../',import.meta.url);
const read=file=>readFileSync(new URL(file,root),'utf8');
const enabled=/src="\/assets\/platform-desktop-layout\.js\?v=1" data-b6l-platform-layout/;
const viewport=/<meta\b(?=[^>]*\bname\s*=\s*["']viewport["'])[^>]*>/i;
function run(script,{width,height,coarse,navigator,search='',nativeMobile=false}) {
  const meta={content:'width=device-width,initial-scale=1'};
  const attributes=[];
  runInNewContext(script,{URLSearchParams,window:{screen:{width,height},navigator,location:{search},matchMedia:()=>({matches:coarse})},document:{querySelector:()=>meta,documentElement:{hasAttribute:name=>name==='data-b6l-native-mobile'&&nativeMobile,setAttribute:name=>attributes.push(name)}}});
  return {meta:meta.content,attributes};
}
test('interior viewport matches the homepage rules including iPad desktop UA and compact opt-out',()=>{
  const inner=read('assets/platform-desktop-layout.js');
  const home=read('index.html').match(/<script id="b6l-home-phone-desktop-view">([\s\S]*?)<\/script>/)[1];
  const samples = [
    {width:390,height:844,coarse:true,navigator:{userAgent:'Mozilla/5.0 (iPhone)'}},
    {width:834,height:1194,coarse:false,navigator:{userAgent:'Mozilla/5.0 (Macintosh)',platform:'MacIntel',maxTouchPoints:5}},
    {width:800,height:1280,coarse:true,navigator:{userAgent:'Mozilla/5.0 (Android 16)'}},
    {width:1280,height:950,coarse:false,navigator:{userAgent:'Mozilla/5.0 (Macintosh)',platform:'MacIntel',maxTouchPoints:0}},
    {width:390,height:844,coarse:true,navigator:{userAgent:'Mozilla/5.0 (iPhone)'},search:'?lang=pt&view=mobile'}
  ];
  for(const sample of samples) assert.deepEqual(run(inner,sample),run(home,sample));
  for(const sample of samples) assert.deepEqual(run(inner,{...sample,nativeMobile:true}),{meta:'width=device-width,initial-scale=1',attributes:[]});
});
test('all public HTML with a viewport uses the shared layout directly or via a verified generated-page loader',()=>{
  const files=execFileSync('git',['ls-files','-z','--','*.html'],{cwd:new URL('.',root),encoding:'utf8'}).split('\0').filter(Boolean);
  let profile=0,direct=0,listen=0;
  const missing=[];
  // These retired routes are intentionally minimal, non-indexable and script-free.
  const retired=new Set([
    'concertos/artistas/index.html','concertos/barcelona/index.html','concertos/lisboa/index.html',
    'oportunidades/index.html','oportunidades/pt/index.html','oportunidades/musica/index.html',
    'oportunidades/musica/pt/index.html','oportunidades/ofertas/index.html'
  ]);
  assert.match(read('assets/artist-profile-language.js'),/layout\.src='\/assets\/platform-desktop-layout\.js\?v=1'/);
  for(const file of files) {
    if(/^(?:cloudflare|tests|docs|scripts)\//.test(file))continue;
    const html=read(file);
    if(!viewport.test(html))continue;
    if(retired.has(file)){
      assert.match(html,/<meta name="robots" content="noindex,follow">/,file);
      assert.doesNotMatch(html,/<form\b|<script\b|mailto:/i,file);
      continue;
    }
    if(file==='index.html'){assert.match(html,/b6l-home-phone-desktop-view/);continue;}
    if(html.includes('src="/assets/artist-profile-language.js')){profile++;continue;}
    if(file==='connect.html'){
      assert.match(html, /<html lang="en" data-b6l-native-mobile>/);
      assert.match(html, /src="\/assets\/platform-desktop-layout\.js\?v=2-connect-native" data-b6l-platform-layout/);
      assert.match(html, /<a id="connect-home" href="\/"[^>]*>Home<\/a>/);
      assert.match(html, /<noscript>[\s\S]*?<a href="\/contacto\/">/);
      direct++;
      continue;
    }
    if(file==='contacto/index.html'){
      assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
      assert.match(html, /<a href="mailto:studiosb6l@gmail\.com">/);
      assert.match(html, /href="\/#b6l-support-robot"/);
      assert.doesNotMatch(html, /1440|platform-desktop-layout|<form\b/);
      continue;
    }
    if(enabled.test(html)){direct++;continue;}
    if(/<main\b[^>]*\bclass="b6l-direct-listen"/.test(html)&&/<script defer src="\/assets\/catalogue-share\.js\?v=1"><\/script>/.test(html)){listen++;continue;}
    missing.push(file);
  }
  assert.deepEqual(missing,[],'Public pages missing the platform layout');
  assert.ok(direct>=140);
  assert.ok(listen>=200,'The generated catalogue listener family is covered');
  assert.ok(profile>=10000);
});

test('standalone catalogue listening loader installs exact shared script once and preserves compact opt-out',()=>{
  const shell=read('assets/platform-desktop-layout.js');
  const catalogue=read('assets/catalogue-share.js');
  function load({listener,existing=false}){
    const appended=[];
    const document={
      head:{append:node=>appended.push(node)},
      documentElement:{lang:'pt'},
      createElement:()=>({setAttribute(key,value){this[key]=value;}}),
      querySelector:selector=>selector==='main.b6l-direct-listen'?listener:
        selector==='script[data-b6l-platform-layout]'&&(existing||appended.length>0),
      querySelectorAll:()=>[],getElementById:()=>null,
    };
    const vm={document,location:{pathname:'/catalogue.html'},window:{},MutationObserver:class{observe(){}},URL};
    runInNewContext(catalogue,vm);runInNewContext(catalogue,vm);
    return appended;
  }
  assert.equal(load({listener:false}).length,0);
  assert.equal(load({listener:true,existing:true}).length,0);
  const links=load({listener:true});
  assert.equal(links.length,1);
  assert.equal(links[0].src,'/assets/platform-desktop-layout.js?v=1');
  assert.equal(links[0]['data-b6l-platform-layout'],'');
  const phone={width:390,height:844,coarse:true,navigator:{userAgent:'Mozilla/5.0 (Android)'}};
  assert.equal(run(shell,phone).meta,'width=1440');
  assert.equal(run(shell,{...phone,search:'?view=mobile'}).meta,'width=device-width,initial-scale=1');
});

test('fallback listening links preserve view=mobile when redirecting to a canonical player',()=>{
 const player={}, nodes={'[data-b6l-url-player]':player};
 const document={documentElement:{},querySelector:key=>nodes[key],querySelectorAll:()=>[],getElementById:()=>null};
 const redirects=[];
 runInNewContext(read('assets/catalogue-share.js'),{document,window:{},MutationObserver:class{observe(){}},URL,URLSearchParams,
   location:{search:'?faixa=voce-me-enganou&view=mobile',pathname:'/ouvir/',replace:href=>redirects.push(href)}});
 assert.deepEqual(redirects,['https://www.studiosb6l.com/obras/voce-me-enganou/?view=mobile']);
});
