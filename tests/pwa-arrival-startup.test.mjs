import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const source=read('assets/arrival/door.js');
function boot({mode='browser',ios=false,ready='complete',hidden=false,hash='',saveData=false}={}) {
  const handlers={}; let creations=0;
  const visit=()=>runInNewContext(source,{
    matchMedia:query=>({matches:query==='(display-mode: '+mode+')'}),
    navigator:{standalone:ios,connection:{saveData}},
    location:{pathname:'/',hash},
    window:{addEventListener:(name,fn)=>{handlers[name]=fn;}},
    document:{readyState:ready,hidden,addEventListener:(name,fn)=>{handlers[name]=fn;},createElement(){creations++;throw Error('STARTUP_DOM_REACHED');}}
  });
  const expected=mode==='browser'&&!ios&&!hidden&&!hash&&!saveData;
  if(ready==='loading'){
    visit();
    assert.equal(creations,0);
    if(expected)assert.throws(()=>handlers.DOMContentLoaded(),/STARTUP_DOM_REACHED/);
    else handlers.DOMContentLoaded();
  }else if(expected)assert.throws(visit,/STARTUP_DOM_REACHED/);
  else visit();
  if(!expected){handlers.pageshow({persisted:true});assert.equal(creations,0);}
  return creations;
}
test('installed app never creates the welcome curtain or video on launch or restored page',()=>{
  for(const mode of ['standalone','fullscreen','minimal-ui','window-controls-overlay']){
    for(const ready of ['loading','complete'])assert.equal(boot({mode,ready}),0);
  }
  assert.equal(boot({ios:true}),0);
});
test('normal web arrival is preserved; existing skip conditions remain',()=>{
  assert.equal(boot(),1);
  assert.equal(boot({ready:'loading'}),1);
  assert.equal(boot({hidden:true}),0);
  assert.equal(boot({hash:'#home'}),0);
  assert.equal(boot({saveData:true}),0);
});
test('versioned startup assets are referenced and included in a fresh PWA shell',()=>{
  const home=read('index.html'),sw=read('service-worker.js'),css=read('assets/arrival/door.css');
  for(const asset of ['door.js?v=2','door.css?v=2']){
    assert.ok(home.includes('/assets/arrival/'+asset));
    assert.ok(sw.includes('/assets/arrival/'+asset));
  }
  const cache = sw.match(/const CACHE='b6l-shell-v(\d+)-[^']+';/);
  assert.ok(cache, 'versioned cache name is required');
  assert.ok(Number(cache[1]) >= 8, 'do not reuse the pre-retirement v7 cache');
  assert.match(sw,/key!==CACHE/); // old shell caches are removed on activation
  assert.match(css,/\(display-mode: standalone\)/);
  assert.match(css,/#b6l-door-intro \{display:none!important\}/);
});
