import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {quoteMusicCart} from '../cloudflare/music-store-quote.mjs';
import catalog from '../config/music-store-catalog.json' with {type:'json'};
import worker from '../cloudflare/artists-api-entry.mjs';
const ids=catalog.slice(0,12).map(t=>t.id);
const call=(input,env={},options={})=>worker.fetch(new Request('https://worker.example/api/shop/quote',{
 method:options.method||'POST',headers:{Origin:options.origin||'https://www.studiosb6l.com','Content-Type':options.contentType||'application/json'},
 ...(!['GET','OPTIONS'].includes(options.method)?{body:options.body??JSON.stringify(input)}:{})
}),env);
test('server catalog stays synchronized with all existing shop titles and track IDs',()=>{
 const html=readFileSync(new URL('../music-store.html',import.meta.url),'utf8');
 const storefront=JSON.parse(html.match(/const tracks = (\[.*?\]);\s*const copy/s)[1]);
 assert.deepEqual(catalog,storefront.map(({id,title})=>({id,title})));
 assert.equal(new Set(catalog.map(t=>t.id)).size,catalog.length);
});
test('single, explicit six-pack and 11-track discounted quotes use integer cents',()=>{
 assert.equal(quoteMusicCart({trackIds:ids.slice(0,1)}).total,299);
 assert.equal(quoteMusicCart({trackIds:ids.slice(0,6)}).total,1794);
 const pack=quoteMusicCart({trackIds:ids.slice(0,6),offer:'six'});
 assert.equal(pack.total,1499);assert.equal(pack.stripeQuantity,1);
 assert.equal(pack.stripePriceId,'price_1UhuNjJ6rjBN2WsrXx4hEslE');
 const bulk=quoteMusicCart({trackIds:ids.slice(0,11),coupon:'B6L11'});
 assert.equal(bulk.subtotal,3289);assert.equal(bulk.discount,329);assert.equal(bulk.total,2960);
 assert.equal(bulk.checkoutEnabled,false);assert.equal(bulk.deliveryEnabled,false);assert.equal(bulk.taxCalculated,false);
 assert.deepEqual(bulk.trackIds,ids.slice(0,11));
});
test('tampering cannot change prices, unlock albums, stack offers or bypass coupon minimum',()=>{
 for(const input of [null,[],{}, {trackIds:[]},{trackIds:['unknown']},{trackIds:[ids[0],ids[0]]},
  {trackIds:ids.slice(0,10),coupon:'B6L11'}, {trackIds:ids.slice(0,6),offer:'six',coupon:'B6L11'},
  {trackIds:ids.slice(0,7),offer:'six'},{trackIds:ids,offer:'album'},{trackIds:ids,coupon:'OTHER'},
  {trackIds:ids,amount:1},{trackIds:ids,quantity:11},{trackIds:ids,title:'forged'},
  {trackIds:Array(101).fill(ids[0])},{trackIds:[{}]}])assert.throws(()=>quoteMusicCart(input));
});
test('quote API enforces origins, request type, byte limit, STOP and isolated preview',async()=>{
 const ok=await call({trackIds:ids});assert.equal(ok.status,200);
 assert.equal(ok.headers.get('Cache-Control'),'no-store');
 assert.equal(ok.headers.get('Access-Control-Allow-Origin'),'https://www.studiosb6l.com');
 assert.equal((await ok.json()).quote.total,3588);
 for(const [options,status] of [[{method:'GET'},405],[{method:'OPTIONS'},204],[{origin:'https://evil.example'},403],[{contentType:'text/plain'},415],[{body:'{'},400],[{body:'x'.repeat(8193)},413]])assert.equal((await call({}, {},options)).status,status);
 assert.equal((await call({trackIds:ids},{STOP_SERVICE:'true'})).status,503);
 assert.equal((await call({trackIds:ids},{PREVIEW_ISOLATED:'true'})).status,503);
});
