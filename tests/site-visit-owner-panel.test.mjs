import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ownerTrafficPanel,readSiteVisitSnapshot } from '../cloudflare/owner-traffic.mjs';
import { describePageOpenTotal } from '../assets/home-page-open-counter.mjs';
import { SITE_VISIT_REFERENCE,parseSiteVisitSnapshot } from '../assets/site-visit-snapshot.mjs';
const values = {schema:1,activationDate:'2026-12-12',throughDate:'2026-12-15',pageViews:9};
const stub = () => Response.json(values);
test('private count displays measured total from zero with the exact public snapshot date interval',async()=>{
 const body=await ownerTrafficPanel({},stub);
 const html=await body.text();
 assert.match(html,/Aberturas de páginas medidas desde zero/);
 assert.match(html,/<strong>9<\/strong>/);
 assert.match(html,/datetime="2026-12-12"/);
 assert.match(html,/datetime="2026-12-15"/);
 assert.doesNotMatch(html,/11297355|11297364/);
 assert.match(html,/Não há números confirmados no painel neste momento/);
 assert.equal(body.headers.get('Cache-Control'),'private, no-store');
 assert.match(body.headers.get('X-Robots-Tag'),/noindex/);
 assert.equal(parseSiteVisitSnapshot(values).pageViews+SITE_VISIT_REFERENCE,11297364);
});
test('genuine zero displays, but absent, malformed and future snapshots are omitted',async()=>{
 const future=new Date(Date.now()+86_400_000).toISOString().slice(0,10);
 for(const fixture of [()=>new Response('404',{status:404}),()=>Response.json({...values,pageViews:'9'}),()=>Response.json({...values,throughDate:future}),()=>Response.json({...values,throughDate:'2026-02-31'}),()=>Response.json({...values,pageViews:Number.MAX_SAFE_INTEGER}),()=>Response.json({...values,activationDate:'<script>'}),()=>{throw Error('private network error')}]) {
  const html=await (await ownerTrafficPanel({},fixture)).text();
  assert.doesNotMatch(html,/site-views-heading|private network error/);
 }
 const html=await (await ownerTrafficPanel({},()=>Response.json({...values,pageViews:0}))).text();
 assert.match(html,/<strong>0<\/strong>/);
});
test('never forwards owner credentials, identifiers or request params to the fixed static fetch',async()=>{
 let calls=0;
 const report=await readSiteVisitSnapshot(async(url,req)=>{
  calls++;
  assert.equal(url,'https://www.studiosb6l.com/assets/site-visit-count.json');
  assert.equal(req.method,'GET');
  assert.equal(req.credentials,'omit');
  assert.equal(req.referrerPolicy,'no-referrer');
  assert.equal(req.redirect,'error');
  assert.deepEqual(req.headers,{Accept:'application/json'});
  return stub();
 });
 assert.equal(calls,1);
 assert.equal(report?.pageViews,9);
});
test('worker still checks owner MFA on the existing route before rendering the panel',()=>{
 const body=readFileSync('cloudflare/artists-api-entry.mjs','utf8');
 const start=body.indexOf("['/administracao/visitas','/administracao/visitas/']");
 const end=body.indexOf('return ownerTrafficPanel(env);',start);
 assert.ok(start>=0&&end>start);
 assert.match(body.slice(start,end),/owner|MFA|mfa/i);
});

test('one additional measured page view increments owner and public displays from the same snapshot',async()=>{
 const fmt=new Intl.NumberFormat('pt-PT');
 for (const n of [0,1,2]) {
  const snapshot={...values,pageViews:n};
  const html=await (await ownerTrafficPanel({},()=>Response.json(snapshot))).text();
  assert.ok(html.includes('<strong>'+fmt.format(n)+'</strong>'));
  const published=describePageOpenTotal('pt-PT',snapshot);
  assert.equal(published.state,'active');
  assert.equal(published.value,fmt.format(SITE_VISIT_REFERENCE+n));
  assert.match(published.detail,/consentimento/);
 }
});
