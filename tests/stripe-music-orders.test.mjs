import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import Stripe from 'stripe';
import {reserveMusicOrder,bindMusicSession,reconcileMusicEvent,musicOrderHistory} from '../cloudflare/stripe-music-orders.mjs';
import {stripeMusicApi} from '../cloudflare/stripe-music-api.mjs';
import {musicStripeGateway} from '../cloudflare/stripe-music-gateway.mjs';
import {hashSessionToken} from '../cloudflare/session-tokens.mjs';
import catalog from '../config/music-store-catalog.json' with {type:'json'};
const ids=catalog.slice(0,11).map(t=>t.id),attempt='11111111-1111-4111-8111-111111111111';
function setup(){
 const sql=new DatabaseSync(':memory:');
 sql.exec("PRAGMA foreign_keys=ON; CREATE TABLE accounts(id TEXT PRIMARY KEY,verified INTEGER,disabled INTEGER); INSERT INTO accounts VALUES('a',1,0),('b',1,0); CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,role TEXT,verified INTEGER,mfa_verified INTEGER,disabled INTEGER,expires_at INTEGER);");
 sql.exec(readFileSync('cloudflare/stripe-music-orders.sql','utf8'));
 const statement=(q,args=[])=>({bind(...values){return statement(q,values);},async first(){return sql.prepare(q).get(...args)||null;},async all(){return {results:sql.prepare(q).all(...args)};},async run(){return {meta:{changes:Number(sql.prepare(q).run(...args).changes)}};}});
 const DB={prepare:q=>statement(q),async batch(statements){sql.exec('BEGIN');try{const result=[];for(const s of statements)result.push(await s.run());sql.exec('COMMIT');return result;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 return {sql,DB};
}
const cart={trackIds:ids,coupon:'B6L11'};
const session=o=>({id:'cs_test_music',object:'checkout.session',managed_payments:{enabled:true},livemode:false,mode:'payment',currency:'eur',amount_total:o.amount,client_reference_id:o.id,metadata:{b6l_order:o.id,b6l_cart:o.fingerprint},status:'open',payment_status:'unpaid',url:'https://checkout.stripe.com/c/pay/cs_test_music'});
const paid=(o,id='evt_paid')=>({id,livemode:false,type:'checkout.session.completed',data:{object:{...session(o),status:'complete',payment_status:'paid',payment_intent:'pi_music'}}});
test('real SQL freezes amounts, retries and account ownership without duplicate orders',async()=>{
 const {sql,DB}=setup();
 const order=await reserveMusicOrder(DB,'a',cart,attempt,false);
 assert.equal(order.amount,2960);
 assert.equal((await reserveMusicOrder(DB,'a',{...cart,trackIds:[...ids].reverse()},attempt,false)).id,order.id);
 await assert.rejects(reserveMusicOrder(DB,'a',{trackIds:ids.slice(0,1)},attempt,false),/conflict/);
 assert.notEqual((await reserveMusicOrder(DB,'b',cart,attempt,false)).id,order.id);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM stripe_music_orders').get().n,2);
 sql.close();
});
test('paid webhooks cannot grant before binding or accept altered amount, cart or mode',async()=>{
 const {sql,DB}=setup(),order=await reserveMusicOrder(DB,'a',cart,attempt,false);
 await assert.rejects(reconcileMusicEvent(DB,paid(order),false),/not yet bound/);
 for(const change of [{amount_total:1},{livemode:true},{client_reference_id:'b'},{metadata:{b6l_order:'other',b6l_cart:'bad'}}])await assert.rejects(bindMusicSession(DB,order,{...session(order),...change}));
 await bindMusicSession(DB,order,session(order));
 for(const change of [{amount_total:1},{currency:'usd'},{client_reference_id:'b'},{metadata:{b6l_order:order.id,b6l_cart:'bad'}},{livemode:true}]){
  const event=paid(order);Object.assign(event.data.object,change);await assert.rejects(reconcileMusicEvent(DB,event,false));
 }
 assert.equal(sql.prepare('SELECT paid_at FROM stripe_music_orders').get().paid_at,null);sql.close();
});
test('delayed settlement, duplicate events and cross-account history are enforced in SQLite',async()=>{
 const {sql,DB}=setup(),order=await reserveMusicOrder(DB,'a',cart,attempt,false);
 await bindMusicSession(DB,order,session(order));
 const unpaid=paid(order);unpaid.data.object.payment_status='unpaid';
 await reconcileMusicEvent(DB,unpaid,false);
 assert.equal((await musicOrderHistory(DB,'a',false))[0].status,'pending');
 const settled=paid(order);settled.type='checkout.session.async_payment_succeeded';
 await reconcileMusicEvent(DB,settled,false,200);await reconcileMusicEvent(DB,settled,false,300);
 assert.equal(sql.prepare('SELECT paid_at FROM stripe_music_orders').get().paid_at,200);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM stripe_music_events').get().n,1);
 assert.equal((await musicOrderHistory(DB,'a',false))[0].status,'paid');
 assert.deepEqual(await musicOrderHistory(DB,'b',false),[]);
 assert.deepEqual(await musicOrderHistory(DB,'a',true),[]);
 assert.equal(JSON.stringify(await musicOrderHistory(DB,'a',false)).includes('payment_intent'),false);sql.close();
});
test('refund arriving before success permanently blocks delivery, including late replays',async()=>{
 const {sql,DB}=setup(),order=await reserveMusicOrder(DB,'a',cart,attempt,false);
 const refund={id:'evt_refund',livemode:false,type:'charge.refunded',data:{object:{object:'charge',payment_intent:'pi_music',amount:2960,amount_refunded:1}}};
 await reconcileMusicEvent(DB,refund,false,100);
 await bindMusicSession(DB,order,session(order));
 await reconcileMusicEvent(DB,paid(order),false,200);
 assert.equal((await musicOrderHistory(DB,'a',false))[0].status,'revoked');
 await reconcileMusicEvent(DB,paid(order,'evt_late'),false,300);
 assert.equal(sql.prepare('SELECT revoked_at FROM stripe_music_orders').get().revoked_at,100);sql.close();
});
test('test gateway rejects live keys, absent isolation review and STOP before external requests',()=>{
 for(const env of [{},{STRIPE_MUSIC_TEST_ENABLED:'true'},{STRIPE_MUSIC_TEST_ENABLED:'true',STRIPE_MUSIC_TEST_DB_VERIFIED:'true',STRIPE_MUSIC_TEST_KEY:'rk_live_fixture'},{STRIPE_MUSIC_TEST_ENABLED:'true',STRIPE_MUSIC_TEST_DB_VERIFIED:'true',STRIPE_MUSIC_TEST_KEY:'rk_test_fixture',STOP_SERVICE:'true'}])assert.throws(()=>musicStripeGateway(env));
});
test('Stripe signatures are verified against the raw body and timestamp',async()=>{
 const secret='whsec_offline_fixture',env={STRIPE_MUSIC_TEST_ENABLED:'true',STRIPE_MUSIC_TEST_DB_VERIFIED:'true',STRIPE_MUSIC_TEST_KEY:'rk_test_offline_fixture',STRIPE_MANAGED_PAYMENTS_VERIFIED:'true',STRIPE_MUSIC_TEST_CATALOG:'{}',STRIPE_MUSIC_TEST_WEBHOOK_SECRET:secret};
 const stripe=new Stripe('rk_test_offline_fixture'),gateway=musicStripeGateway(env);
 const payload=JSON.stringify({id:'evt_offline',livemode:false,type:'unhandled',data:{object:{}}});
 const signature=stripe.webhooks.generateTestHeaderString({payload,secret});
 assert.equal((await gateway.verify(payload,signature)).id,'evt_offline');
 await assert.rejects(gateway.verify(payload+' ',signature));
 await assert.rejects(gateway.verify(payload,stripe.webhooks.generateTestHeaderString({payload,secret,timestamp:1})));
});
test('HTTP checkout requires a current account, origin, limiter and server-owned cart',async()=>{
 const {sql,DB}=setup(),token='a'.repeat(43),hash=await hashSessionToken(token);
 sql.prepare('INSERT INTO sessions VALUES(?,?,?,?,?,?,?)').run(hash,'a','visitor',1,0,0,Date.now()+60000);
 const env={DB,STRIPE_MUSIC_TEST_ENABLED:'true',STRIPE_MUSIC_TEST_DB_VERIFIED:'true',AUTH_RATE_LIMIT:{limit:async()=>({success:true})}};
 let calls=0;
 const options={gatewayFactory:()=>({checkout:async o=>{calls++;return session(o);},verify:async()=>{throw Error('signature');}})};
 const request=(body,headers={},path='/api/shop/checkout',method='POST')=>new Request('https://worker.example'+path,{method,headers:{Origin:'https://www.studiosb6l.com','Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1',Authorization:'Bearer '+token,...headers},...(method==='POST'?{body:JSON.stringify(body)}:{})});
 const body={attempt,cart};
 assert.equal((await stripeMusicApi(request(body),{},options)).status,503);
 assert.equal((await stripeMusicApi(request(body,{Origin:'https://evil.example'}),env,options)).status,403);
 assert.equal((await stripeMusicApi(request(body,{Authorization:''}),env,options)).status,401);
 assert.equal((await stripeMusicApi(request({...body,amount:1}),env,options)).status,400);
 assert.equal((await stripeMusicApi(request(null,{},'/api/shop/checkout','OPTIONS'),env,options)).status,204);
 assert.equal((await stripeMusicApi(request(body),env,options)).status,200);
 assert.equal(calls,1);
 assert.equal((await stripeMusicApi(request(body),env,{gatewayFactory:()=>({checkout:async o=>({...session(o),status:'expired',url:null})})})).status,409);
 sql.prepare("UPDATE accounts SET disabled=1 WHERE id='a'").run();
 assert.equal((await stripeMusicApi(request(body),env,options)).status,401);
 sql.close();
});
test('gateway reuses approved prices, validates Stripe drift and never trusts coupon metadata',async()=>{
 const {sql,DB}=setup(),order=await reserveMusicOrder(DB,'a',cart,attempt,false);
 const env={STRIPE_MUSIC_TEST_ENABLED:'true',STRIPE_MUSIC_TEST_DB_VERIFIED:'true',STRIPE_MUSIC_TEST_KEY:'rk_test_fixture',STRIPE_MANAGED_PAYMENTS_VERIFIED:'true',STRIPE_MUSIC_TEST_CATALOG:JSON.stringify({track:{price:'price_track',product:'prod_track',taxCode:'txcd_10401100'},coupon:'B6L11'})};
 const price={object:'price',active:true,livemode:false,currency:'eur',unit_amount:299,tax_behavior:'inclusive',type:'one_time',recurring:null,transform_quantity:null,billing_scheme:'per_unit',product:{id:'prod_track',active:true,tax_code:'txcd_10401100'}};
 const coupon={id:'B6L11',livemode:false,valid:true,percent_off:10,amount_off:null,duration:'once'};
 let created=0,parameters,requestOptions;
 const client={prices:{retrieve:async()=>price},coupons:{retrieve:async()=>coupon},checkout:{sessions:{create:async(p,o)=>{created++;parameters=p;requestOptions=o;return session(order);},retrieve:async()=>({...session(order),status:'expired',url:null})}}};
 const gateway=musicStripeGateway(env,client);
 await gateway.checkout(order);
 assert.deepEqual(parameters.line_items,[{price:'price_track',quantity:11}]);
 assert.deepEqual(parameters.discounts,[{coupon:'B6L11'}]);
 assert.deepEqual(parameters.managed_payments,{enabled:true});
 assert.equal(parameters.automatic_tax,undefined);
 assert.equal(parameters.adaptive_pricing,undefined);
 assert.equal(parameters.invoice_creation,undefined);
 assert.equal(parameters.payment_method_types,undefined);
 assert.equal(parameters.allow_promotion_codes,undefined);
 assert.equal(requestOptions.idempotencyKey,'b6l-music-test-'+order.id);
 assert.equal(parameters.client_reference_id,order.id);
 price.tax_behavior='exclusive';await assert.rejects(gateway.checkout(order),/price drift/);price.tax_behavior='inclusive';
 price.product.tax_code='txcd_00000000';await assert.rejects(gateway.checkout(order),/price drift/);price.product.tax_code='txcd_10401100';
 price.unit_amount=1;await assert.rejects(gateway.checkout(order),/price drift/);price.unit_amount=299;
 price.livemode=true;await assert.rejects(gateway.checkout(order),/price drift/);price.livemode=false;
 coupon.percent_off=99;await assert.rejects(gateway.checkout(order),/coupon drift/);coupon.percent_off=10;
 coupon.applies_to={products:['other']};await assert.rejects(gateway.checkout(order),/coupon drift/);delete coupon.applies_to;
 assert.equal((await gateway.checkout({...order,session_id:'cs_old'})).status,'expired');
 assert.equal(created,1);sql.close();
});
test('webhook HTTP rejects unsigned and live events and body size is bounded',async()=>{
 const {sql,DB}=setup();
 const env={DB,STRIPE_MUSIC_TEST_ENABLED:'true',STRIPE_MUSIC_TEST_DB_VERIFIED:'true'};
 const request=body=>new Request('https://worker.example/api/billing/stripe/music/webhook',{method:'POST',headers:{'Content-Type':'application/json'},body});
 assert.equal((await stripeMusicApi(request('{}'),env,{gatewayFactory:()=>({verify:async()=>{throw Error('unsigned');}})})).status,400);
 assert.equal((await stripeMusicApi(request('{}'),env,{gatewayFactory:()=>({verify:async()=>({livemode:true})})})).status,400);
 let verified=false;
 assert.equal((await stripeMusicApi(request('x'.repeat(65537)),env,{gatewayFactory:()=>({verify:async()=>{verified=true;}})})).status,400);
 assert.equal(verified,false);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM stripe_music_events').get().n,0);sql.close();
});

test('Managed Payments must be confirmed on the bound and paid Sessions',async()=>{
 const {sql,DB}=setup(),order=await reserveMusicOrder(DB,'a',cart,attempt,false);
 for(const managed of [undefined,null,{enabled:false}])await assert.rejects(bindMusicSession(DB,order,{...session(order),managed_payments:managed}));
 await bindMusicSession(DB,order,session(order));
 const event=paid(order);event.data.object.managed_payments={enabled:false};
 await assert.rejects(reconcileMusicEvent(DB,event,false),/mismatch/);
 assert.equal((await musicOrderHistory(DB,'a',false))[0].status,'pending');
 const converted=paid(order);converted.data.object.presentment_details={presentment_currency:'usd',presentment_amount:3200};
 await reconcileMusicEvent(DB,converted,false);
 assert.equal((await musicOrderHistory(DB,'a',false))[0].amount,2960);sql.close();
});
