import {quoteMusicCart} from './music-store-quote.mjs';
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
export async function reserveMusicOrder(db,accountId,input,attempt,livemode,now=Date.now()){
 if(typeof accountId!=='string'||!accountId||typeof livemode!=='boolean'||!/^[a-f0-9-]{36}$/.test(attempt||''))throw Error('Invalid order request');
 const quote=quoteMusicCart(input);
 // Canonical item ordering makes retries independent of browser ordering.
 const cart={trackIds:[...quote.trackIds].sort(),offer:quote.offer,coupon:quote.coupon||''};
 const fingerprint=await digest(JSON.stringify(cart));
 const id=crypto.randomUUID();
 await db.prepare('INSERT OR IGNORE INTO stripe_music_orders(id,account_id,attempt,fingerprint,cart_json,amount,currency,livemode,created_at) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,accountId,attempt,fingerprint,JSON.stringify(cart),quote.total,'eur',Number(livemode),now).run();
 const order=await db.prepare('SELECT * FROM stripe_music_orders WHERE account_id=? AND attempt=? AND livemode=?').bind(accountId,attempt,Number(livemode)).first();
 if(!order||order.fingerprint!==fingerprint||order.amount!==quote.total)throw Error('Order retry conflict');
 return order;
}
export async function bindMusicSession(db,order,session){
 if(!/^cs_/.test(session?.id||'')||session.managed_payments?.enabled!==true||session.livemode!==Boolean(order.livemode)||session.mode!=='payment'||session.currency!=='eur'||session.amount_total!==order.amount||session.client_reference_id!==order.id||session.metadata?.b6l_order!==order.id||session.metadata?.b6l_cart!==order.fingerprint)throw Error('Session does not match order');
 await db.prepare('UPDATE stripe_music_orders SET session_id=? WHERE id=? AND (session_id IS NULL OR session_id=?)').bind(session.id,order.id,session.id).run();
 const row=await db.prepare('SELECT session_id FROM stripe_music_orders WHERE id=?').bind(order.id).first();
 if(row?.session_id!==session.id)throw Error('Session binding conflict');
}
// Only call after signature and environment verification. Paid and revoked are
// independent, monotonic facts: a late success can never erase a risk block.
export async function reconcileMusicEvent(db,event,livemode,now=Date.now()){
 if(!/^evt_/.test(event?.id||'')||event.livemode!==livemode)throw Error('Invalid payment mode');
 const object=event.data?.object;
 const risk=(event.type==='charge.refunded'&&object?.object==='charge'&&Number.isSafeInteger(object.amount_refunded)&&object.amount_refunded>0)||(['charge.dispute.created','charge.dispute.closed'].includes(event.type)&&object?.object==='dispute');
 if(risk){
  if(typeof object.payment_intent!=='string'||!/^pi_/.test(object.payment_intent))throw Error('Missing payment reference');
  await db.batch([
   db.prepare('INSERT OR IGNORE INTO stripe_music_events VALUES(?,NULL,?)').bind(event.id,now),
   db.prepare('INSERT OR IGNORE INTO stripe_music_payment_blocks VALUES(?,?)').bind(object.payment_intent,now),
   db.prepare('UPDATE stripe_music_orders SET revoked_at=COALESCE(revoked_at,?) WHERE payment_intent_id=? AND livemode=?').bind(now,object.payment_intent,Number(livemode))
  ]);return {received:true};
 }
 if(!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type))return {received:true};
 if(object?.object!=='checkout.session'||object.mode!=='payment'||object.status!=='complete'||object.payment_status!=='paid')return {received:true};
 if(object.livemode!==livemode||typeof object.id!=='string'||!/^cs_/.test(object.id)||typeof object.payment_intent!=='string'||!/^pi_/.test(object.payment_intent))throw Error('Invalid paid session');
 const id=object.metadata?.b6l_order;
 // Other integrations sharing the account are deliberately ignored.
 if(typeof id!=='string')return {received:true};
 const order=await db.prepare('SELECT * FROM stripe_music_orders WHERE id=? AND livemode=?').bind(id,Number(livemode)).first();
 if(!order||order.session_id!==object.id)throw Error('Order session not yet bound');
 if(object.managed_payments?.enabled!==true||object.currency!==order.currency||object.amount_total!==order.amount||object.client_reference_id!==order.id||object.metadata.b6l_cart!==order.fingerprint)throw Error('Paid session mismatch');
 if(order.payment_intent_id&&order.payment_intent_id!==object.payment_intent)throw Error('Payment binding conflict');
 await db.batch([
  db.prepare('INSERT OR IGNORE INTO stripe_music_events VALUES(?,?,?)').bind(event.id,order.id,now),
  db.prepare('UPDATE stripe_music_orders SET paid_at=COALESCE(paid_at,?),payment_intent_id=?,revoked_at=COALESCE(revoked_at,(SELECT blocked_at FROM stripe_music_payment_blocks WHERE payment_intent_id=?)) WHERE id=? AND session_id=? AND (payment_intent_id IS NULL OR payment_intent_id=?)').bind(now,object.payment_intent,object.payment_intent,order.id,object.id,object.payment_intent)
 ]);
 return {received:true};
}
export async function musicOrderHistory(db,accountId,livemode){
 const rows=await db.prepare('SELECT id,cart_json,amount,currency,paid_at,revoked_at,created_at FROM stripe_music_orders WHERE account_id=? AND livemode=? ORDER BY created_at DESC,id LIMIT 50').bind(accountId,Number(livemode)).all();
 return (rows.results||[]).map(r=>({id:r.id,items:JSON.parse(r.cart_json).trackIds,amount:r.amount,currency:r.currency,createdAt:r.created_at,status:r.revoked_at!==null?'revoked':r.paid_at!==null?'paid':'pending',deliveryEnabled:false}));
}
