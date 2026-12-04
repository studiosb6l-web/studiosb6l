import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const home=read('index.html');
const detail=read('oportunidades/ver/index.html');

test('home CSS preserves catalogue separation but lets explicitly opened work appear',()=>{
 const separation=home.match(/<style id="founder-catalogue-separation">([^<]+)<\/style>/)?.[1];
 assert(separation);
 assert.match(separation,/#selected-works,#work-detail\[hidden\],#stage/);
 assert.doesNotMatch(separation,/#work-detail\s*[,\{]/);
 assert.match(home,/<section[^>]*id="work-detail" hidden>/);
 assert.match(home,/<h2 id="detail-title" tabindex="-1">/);
});

function simulate(hash){
 const code=home.slice(home.indexOf('let activeDetail=null, workReturnFocus=null;'),home.indexOf('renderDetail(0);followWorkHash();')+'renderDetail(0);followWorkHash();'.length);
 const calls=[],listeners={},nodes={};
 for(const id of ['work-detail','detail-title','work-back','listen','language','card']){
  nodes[id]={hidden:id==='work-detail',dataset:{detailOpen:'3'},addEventListener:(name,fn)=>listeners[id+name]=fn,scrollIntoView:()=>calls.push(['scroll',id]),focus:()=>calls.push(['focus',id]),getClientRects:()=>[{}]};
 }
 const location={hash};
 const ctx={document:{querySelectorAll:()=>[nodes.card],getElementById:id=>nodes[id]},history:{replaceState:(_a,_b,v)=>{location.hash=v}},location,renderDetail:i=>calls.push(['render',i]),requestAnimationFrame:cb=>cb(),window:{addEventListener:(name,fn)=>listeners[name]=fn}};
 runInNewContext(code,ctx);
 return {nodes,location,calls,listeners};
}
test('all five links reveal the matching work then return to the visible listening section',()=>{
 for(let n=1;n<=5;n++){
  const {nodes,location,calls,listeners}=simulate('#work-'+n);
  assert.equal(nodes['work-detail'].hidden,false);
  assert.deepEqual(calls.slice(-3),[['render',n-1],['scroll','work-detail'],['focus','detail-title']]);
  listeners['work-backclick']();
  assert.equal(nodes['work-detail'].hidden,true);
  assert.equal(location.hash,'#listen');
  assert.deepEqual(calls.at(-1),['scroll','listen']);
 }
});
test('normal homepage keeps detail closed, local opening restores focus, and hash changes work',()=>{
 const {nodes,location,calls,listeners}=simulate('#home');
 assert.equal(nodes['work-detail'].hidden,true);
 listeners.cardclick();
 assert.equal(location.hash,'#work-4');
 assert.equal(nodes['work-detail'].hidden,false);
 listeners['work-backclick']();
 assert.deepEqual(calls.slice(-2),[['focus','card'],['scroll','card']]);
 location.hash='#work-2';listeners.hashchange();
 assert.deepEqual(calls.at(-3),['render',1]);
 location.hash='#work-7';listeners.hashchange();
 assert.equal(nodes['work-detail'].hidden,true);
});
test('public opportunity preferences leads to the account login, not the protected Worker route',()=>{
 assert.match(detail,/<a href="https:\/\/studiosb6l-artists-api\.studiosb6l\.workers\.dev\/conta\/">Entrar para definir os meus interesses e países<\/a>/);
 assert.doesNotMatch(detail,/<a[^>]+href="[^"]+\/interests\/"/);
 assert.match(detail,/My Interests &amp; Opportunities/);
});
