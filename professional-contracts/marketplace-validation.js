// Server-side validation foundation. Never trust client-supplied identity or status.
const categories=new Set(['Music performance','Production','Composition','Education','Dance','Film and theatre','Other']);
const bounded=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max;
export function validateService(input){
 if(!input||!bounded(input.title,3,120)||!bounded(input.description,10,2000)||!categories.has(input.category))return false;
 return input.currency==='EUR'&&(input.price_from_cents===null||(Number.isSafeInteger(input.price_from_cents)&&input.price_from_cents>=0));
}
export function validateRequest(input){return Boolean(input&&bounded(input.service_id,1,128)&&bounded(input.brief,10,4000));}
export function validateQuote(input,now){
 return Boolean(input&&bounded(input.request_id,1,128)&&bounded(input.deliverables,10,4000)&&Number.isSafeInteger(input.gross_cents)&&input.gross_cents>0&&Number.isFinite(now)&&typeof input.expires_at==='string'&&Date.parse(input.expires_at)>now);
}
