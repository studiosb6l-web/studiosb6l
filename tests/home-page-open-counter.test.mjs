import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {describePageOpenTotal, PAGE_OPEN_DISPLAY_BASE, PAGE_OPEN_PATH, parsePageOpenTotal,
  publicCounterPosition, readPageOpenTotal} from '../assets/home-page-open-counter.mjs';

const snapshot={schema:1,activationDate:'2026-12-11',throughDate:'2026-12-16',pageViews:12};
const response=(object=snapshot)=>new Response(JSON.stringify(object),{headers:{'Content-Type':'application/json; charset=utf-8'}});

test('reads only the verified same-origin static snapshot without cookies, redirects or referrer',async()=>{
  let calls=0;
  const fetcher=(url,flags)=>{
    calls++;
    assert.equal(url,'https://www.studiosb6l.com/assets/site-visit-count.json');
    assert.equal(flags.method,'GET');
    assert.equal(flags.credentials,'omit');
    assert.equal(flags.mode,'same-origin');
    assert.equal(flags.referrerPolicy,'no-referrer');
    assert.equal(flags.redirect,'error');
    assert.ok(flags.signal instanceof AbortSignal);
    return response();
  };
  for (const value of [undefined,'','https://outside.test/assets/site-visit-count.json',PAGE_OPEN_PATH+'?user=id'])
    assert.equal(await readPageOpenTotal(value,'https://www.studiosb6l.com',fetcher),null);
  assert.equal(calls,0);
  assert.deepEqual(await readPageOpenTotal(PAGE_OPEN_PATH,'https://www.studiosb6l.com',fetcher),snapshot);
  assert.equal(calls,1);
});

test('the snapshot rejects invalid periods, fake types and unsafe totals',async()=>{
  assert.equal(parsePageOpenTotal({...snapshot,pageViews:0}).pageViews,0);
  assert.equal(parsePageOpenTotal({...snapshot,activationDate:'2028-02-29',throughDate:'2028-02-29'},new Date('2028-03-01T10:00:00Z')).activationDate,'2028-02-29');
  for (const bad of [
    null,{pageViews:12,since:'2026-12-18'},{...snapshot,schema:2},
    ...[-1,.1,'12',null,Infinity,NaN,Number.MAX_SAFE_INTEGER].map(pageViews=>({...snapshot,pageViews})),
    ...['2026-02-29','2026-12-10','n/a','2026-12-22T00:00:00Z'].map(throughDate=>({...snapshot,throughDate})),
  ]) assert.equal(parsePageOpenTotal(bad),null);
  for (const res of [
    new Response('404',{status:404}), new Response('{}',{headers:{'Content-Type':'text/html'}}),
    new Response('<html>',{headers:{'Content-Type':'application/json'}}),response({value:4000}),
  ]) assert.equal(await readPageOpenTotal(PAGE_OPEN_PATH,'https://www.studiosb6l.com',()=>res),null);
  assert.equal(await readPageOpenTotal(PAGE_OPEN_PATH,'https://www.studiosb6l.com',()=>Promise.reject(Error('offline'))),null);
});

test('all ten languages distinguish the editorial reference from verified page opens',()=>{
  for(const lang of ['pt','en','es','fr','de','ja','zh-Hans','ar','ru','uk']) {
    const fallback=describePageOpenTotal(lang,null);
    const live=describePageOpenTotal(lang,snapshot);
    const format=new Intl.NumberFormat(lang);
    assert.equal(fallback.state,'inactive');
    assert.equal(fallback.value,format.format(PAGE_OPEN_DISPLAY_BASE));
    assert.equal(live.state,'active');
    assert.equal(live.value,format.format(PAGE_OPEN_DISPLAY_BASE+snapshot.pageViews));
    assert.ok(live.detail.includes(fallback.value));
    assert.ok(live.detail.includes(live.value));
    assert.ok(live.detail.includes(format.format(snapshot.pageViews)));
    assert.ok(!live.detail.includes('{'));
    assert.notEqual(fallback.label,live.label);
  }
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.match(html,/id="b6l-public-count-display" data-count-state="inactive" data-page-view-endpoint=""/);
  assert.match(html,/\/assets\/home-page-open-counter\.mjs/);
});

test('the compact counter remains under the existing robot, with the same gap and collision guards',()=>{
  const robot={left:10,bottom:600,height:64};
  const view={left:0,top:0,width:390,height:844,scale:1};
  assert.deepEqual(publicCounterPosition(robot,view,false),{left:10,top:605,scale:1});
  assert.deepEqual(publicCounterPosition(robot,{...view,scale:2},false),{left:10,top:602.5,scale:.5});
  assert.equal(publicCounterPosition(robot,view,true),null);
  assert.equal(publicCounterPosition({...robot,bottom:820},view,false),null);
  assert.equal(publicCounterPosition({...robot,left:300},view,false),null);
  assert.equal(publicCounterPosition(robot,view,false,()=>true),null);
});
