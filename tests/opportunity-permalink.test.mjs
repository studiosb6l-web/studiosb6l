import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {renderOffer} from '../scripts/render-opportunity-permalinks.mjs';
import {ACCOUNT_ORIGIN,WEBSITE_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {vocalistOpportunities,VOCALIST_APPLICATIONS,LEGACY_APPLICATION} from '../cloudflare/vocalist-opportunities.mjs';
const base='/oportunidades/ofertas/';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const sitemap=read('sitemap.xml');
const titles=[...sitemap.matchAll(/<loc>https:\/\/www\.studiosb6l\.com(\/oportunidades\/ofertas\/[a-z0-9-]+\/)\<\/loc>/g)].map(m=>m[1]);
const index=read('oportunidades/ofertas/index.html');
const verifiedAdditional={
  "/oportunidades/ofertas/curadoria-derby-aud/": "https://derbytheatre.co.uk/job/sound-technician-2/",
  "/oportunidades/ofertas/curadoria-eto-cond/": "https://englishtouringopera.org.uk/about-eto/jobs/current-vacancies/music-director/",
  "/oportunidades/ofertas/curadoria-jundiai/": "https://jundiai.sp.gov.br/noticias/2026/12/10/prazo-de-inscricoes-para-o-nucleo-profissional-do-coral-municipal-de-jundiai-e-prorrogado-ate-7-de-janeiro/",
  "/oportunidades/ofertas/curadoria-strasbourg-db/": "https://philharmonique.strasbourg.eu/-/contrebasse-solo"
};

test('all published offer URLs are unique, canonical, visible in the directory and keep gates except for explicitly verified public employer sources',()=>{
 assert.ok(titles.length>0);
 assert.equal(new Set(titles).size,titles.length);
 assert.equal(new Set(readdirSync(new URL('../oportunidades/ofertas/',import.meta.url),{withFileTypes:true}).filter(x=>x.isDirectory())).size>=titles.length,true);
 for(const path of titles){
  const html=read(path.slice(1)+'index.html');
  assert.match(index,/<meta name="robots" content="noindex,follow">/);
  assert.doesNotMatch(index,/<article\b|data-opportunity-index/);
  assert.ok(html.includes('rel="canonical" href="'+WEBSITE_ORIGIN+path+'"'));
  assert.match(html,/<h1>[^<]+<\/h1>/);
  assert.match(html,/unavailable_after: \d{4}-\d{2}-\d{2}T/);
  assert.doesNotMatch(html,/application\/ld\+json|schema.org\/JobPosting/);
  for(const [,href] of html.matchAll(/href="(https?:\/\/[^" ]+)"/g)){
   const url=new URL(href.replaceAll('&amp;','&'));
   if(url.origin===WEBSITE_ORIGIN){assert.equal(url.pathname,path);continue;}
   if(path===base+'curadoria-hk-marriott-hot/'&&url.href==='https://careers.marriott.com/event-coordinator/job/P1-6312384-0')continue;
   if(verifiedAdditional[path]===url.href)continue;
   assert.equal(url.origin,ACCOUNT_ORIGIN);assert.ok([VOCALIST_APPLICATIONS,LEGACY_APPLICATION].includes(url.pathname));
  }
 }
 for(const page of ['oportunidades/musica/index.html','oportunidades/musica/pt/index.html']){
  const retired=read(page);
  assert.match(retired,/<meta name="robots" content="noindex,follow">/);
  assert.doesNotMatch(retired,/data-opportunity-detail/);
 }
});
test('both application entrances reject unauthenticated visits and do not disclose the destination',async()=>{
 for(const path of [VOCALIST_APPLICATIONS,LEGACY_APPLICATION+'?id=official-au-audition']){
  const r=await vocalistOpportunities(new Request(ACCOUNT_ORIGIN+path),{},Date.now());
  assert.equal(r.status,401);assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');
  assert.doesNotMatch(await r.text(),/https:\/\/private\.invalid|Candidatura oficial/);
 }
});
test('external destinations are rejected and HTML from data is escaped',()=>{
 const bad={slug:'x',title:'<b>unsafe</b>',place:'Lisboa',expires:'2027-01-01T00:00:00Z',cta:'https://outside.invalid/apply'};
 assert.throws(()=>renderOffer(bad),/Unexpected public application gateway/);
 const html=renderOffer({...bad,cta:ACCOUNT_ORIGIN+LEGACY_APPLICATION+'?lang=pt&id=official-test'});
 assert.ok(html.includes('&lt;b&gt;unsafe&lt;/b&gt;'));assert.ok(html.includes('lang=pt&amp;id='));
});
test('closing an offer hides its listing and removes its CTA as soon as the page checks expiry',()=>{
 const active={remove(){this.removed=true}},closed={hidden:true};
 const row=(x,list=false)=>({dataset:{opportunityExpiry:x},hasAttribute:()=>list,querySelector:s=>s.includes('active')?active:closed});
 const expired=row('2026-01-01T00:00:00Z'); const indexRow=row('2026-01-01T00:00:00Z',true); const open=row('2027-01-01T00:00:00Z',true);
 runInNewContext(read('assets/opportunity-permalink.js'),{document:{querySelectorAll:()=>[expired,indexRow,open]},window:{addEventListener(){}},setInterval(){},Date:class extends Date{static now(){return Date.parse('2026-12-12T00:00:00Z')}}});
 assert.ok(active.removed);assert.equal(closed.hidden,false);assert.equal(indexRow.hidden,true);assert.equal(open.hidden,undefined);
});

test('verified Marriott posting has the free official link, verification date and no subscribers-only application copy',()=>{
 const html=read('oportunidades/ofertas/curadoria-hk-marriott-hot/index.html');
 assert.match(html,/Fonte direta/);
 assert.match(html,/<time datetime="2026-12-20">20\/12\/2026<\/time>/);
 assert.match(html,/Candidatura externa gratuita — feita diretamente no portal do empregador, sem pagamento à STUDIOSB6L\./);
 assert.doesNotMatch(html,/candidatura para subscritores|workers\.dev/);
});
test('public artists directory describes MusicBrainz without implying member counts',()=>{
 const html=read('concertos/artistas/index.html');
 assert.match(html,/<meta name="robots" content="noindex,follow">/);
 assert.match(html,/Page removed/);
 assert.ok(html.includes('href="/"'));
 assert.doesNotMatch(html,/4\.500|localCatalog=data|<form\b/);
});

test('new individually verified offers publish only approved employer sources and verification date',()=>{
 for(const [path,url] of Object.entries(verifiedAdditional)){
  const html=read(path.slice(1)+'index.html');
  assert.ok(html.includes('href="'+url+'"'));
  assert.match(html,/<time datetime="2026-12-21">21\/12\/2026<\/time>/);
  assert.match(html,/Candidatura externa gratuita/);
  assert.doesNotMatch(html,/candidatura para subscritores|workers\.dev/);
 }
 assert.doesNotMatch(index,/A candidatura oficial é reservada aos subscritores/);
});
