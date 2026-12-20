import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('home routes remain localized public guides and do not bypass plans or sign-in',()=>{
 const html=read('index.html');
 const routes=[...html.matchAll(/<a id="[^"]+" href="(\/guias-estudio\/[^"]+\/)" data-b6l-guide="([^"]+)">([^<]+)<\/a>/g)];
 assert.deepEqual(routes.map(([,path,name])=>[path,name]),['explorar','analisar','label','planos'].map(name=>['/guias-estudio/'+name+'/',name]));
 const source=html.match(/<script>(\(\(\)=>\{(?=[^<]*?const labels=\{"en":\["Explore Raio-X")[\s\S]*?)<\/script>/)?.[1];
 assert.ok(source);
 const node={};
 const links=routes.map(([,href,b6lGuide])=>({href,dataset:{b6lGuide}}));
 let rerender;
 const lang={lang:'en'};
 runInNewContext(source,{encodeURIComponent,document:{documentElement:lang,querySelectorAll:()=>links,getElementById:()=>node},MutationObserver:class{constructor(fn){rerender=fn;}observe(){}}});
 assert.equal(links[2].textContent,'Enter the LABEL studio');
 assert.match(node.textContent,/eligible active paid plan/);
 lang.lang='pt';rerender();
 assert.equal(links[2].textContent,'Entrar no estúdio LABEL');
 assert.equal(links[2].href,'/guias-estudio/label/?lang=pt');
 assert.equal(links[1].href,'/guias-estudio/analisar/?lang=pt');
 assert.match(node.textContent,/plano pago, ativo e compatível/);
 for (const [,path] of routes.slice(1,3)) {
  const guide=read(path.slice(1)+'index.html');
  assert.match(guide, /id="liveTool" href="\/conta\/"/);
  assert.match(guide, /id="plans"[^>]+href="\/guias-estudio\/planos\/\?lang=en"/);
 }
});
test('label preserves the masthead and studio link; motion is optional and plays only twice',()=>{
 const label=read('label/index.html'),css=read('assets/studio-online.css');
 assert.match(label,/<svg class="label-lockup"/);
 assert.match(label,/<p class="studio-kicker">Records · Recording Studio <strong class="b6l-online-badge">BETA<\/strong>/);
 assert.match(label,/Records · Estúdio de Gravação/);
 assert.match(label,/href="https:\/\/studiosb6l-artists-api.studiosb6l.workers.dev\/estudio\/\?sala=label">Open recording studio/);
 assert.match(css,/@media \(prefers-reduced-motion: no-preference\)/);
 assert.match(css,/animation: b6l-online-glow 1.25s ease-in-out 2;/);
 assert.doesNotMatch(css,/infinite|opacity/);
});

test('Label tour is not a purchase or recording surface, and account offers real no-script help',()=>{
 const label=read('label/index.html'), demo=read('assets/studio-previews/explainer.js'), account=read('conta/index.html');
 assert.match(label,/data-studio-preview="label" data-preview-only/);
 assert.match(label,/Studio recording and export are reserved for active PRO BUSINESS accounts/);
 assert.match(label,/Free VISITOR registration is separate/);
 assert.match(demo,/if\(!previewOnly\)topActions.append\(topPlan\)/);
 assert.match(demo,/select.value=lang/);
 assert.match(account,/<noscript>.*mailto:studiosb6l@gmail\.com.*registration support.*<\/noscript>/);
});
