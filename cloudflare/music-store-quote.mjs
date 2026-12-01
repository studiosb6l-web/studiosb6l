import catalog from '../config/music-store-catalog.json' with {type:'json'};
import {STRIPE_MUSIC} from './stripe-commercial-catalog.mjs';
const tracks=new Map(catalog.map(t=>[t.id,t.title]));
// No price, quantity, coupon metadata or title supplied by a client is trusted.
// The snapshot is a quote only: a paid order must freeze its own items before
// Checkout, then be fulfilled from a verified webhook against that stored order.
export function quoteMusicCart(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid cart');
 if(Object.keys(input).some(k=>!['trackIds','offer','coupon'].includes(k)))throw Error('Unexpected cart field');
 const {trackIds,offer='tracks',coupon=''}=input;
 if(!Array.isArray(trackIds)||trackIds.length<1||trackIds.length>100)throw Error('Select between 1 and 100 tracks');
 if(trackIds.some(id=>typeof id!=='string'||!tracks.has(id))||new Set(trackIds).size!==trackIds.length)throw Error('Unknown or duplicate track');
 if(!['tracks','six'].includes(offer))throw Error('Unknown offer');
 if(offer==='six'&&trackIds.length!==6)throw Error('The six-track pack requires exactly six tracks');
 if(coupon!==''&&coupon!==STRIPE_MUSIC.coupon)throw Error('Unknown coupon');
 if(coupon&&(offer!=='tracks'||trackIds.length<11))throw Error('B6L11 requires at least 11 individual tracks');
 const subtotal=offer==='six'?STRIPE_MUSIC.six.amount:STRIPE_MUSIC.track.amount*trackIds.length;
 const discount=coupon?Math.round(subtotal/10):0;
 return {
  currency:'eur',offer,trackIds:[...trackIds],items:trackIds.map(id=>({id,title:tracks.get(id)})),
  quantity:trackIds.length,subtotal,discount,total:subtotal-discount,coupon:coupon||null,
  stripePriceId:STRIPE_MUSIC[offer==='six'?'six':'track'].price,
  stripeQuantity:offer==='six'?1:trackIds.length,
  checkoutEnabled:false,deliveryEnabled:false,taxCalculated:false
 };
}
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
export async function musicStoreQuoteApi(request){
 if(request.method!=='POST')return reply(405,{error:'Method not allowed'});
 if(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply(415,{error:'JSON required'});
 // Bound bytes actually received, including requests without Content-Length.
 const reader=request.body?.getReader();
 if(!reader)return reply(400,{error:'Cart required'});
 let size=0;const chunks=[];
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8192){await reader.cancel();return reply(413,{error:'Cart too large'});}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 let input;
 try{input=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{return reply(400,{error:'Invalid JSON'});}
 try{return reply(200,{quote:quoteMusicCart(input)});}catch(e){return reply(400,{error:e.message});}
}
