// CC0 official public employment metadata only. Never copy contact details.
// This adapter performs no network request and does not enable a scheduler.
export function normalizeJobtech(payload,now=Date.now()){
 if(!Number.isSafeInteger(now)||!Array.isArray(payload?.hits))throw Error('Invalid source snapshot');
 const seen=new Set(),items=[];
 for(const row of payload.hits.slice(0,100)){
  if(row?.removed!==false||typeof row.id!=='string'||!/^\d{1,20}$/.test(row.id)||seen.has(row.id)||typeof row.headline!=='string'||!row.headline.trim()||row.headline.length>200)continue;
  if(!['musiker','musiker, populärmusik','kantor'].includes(row.occupation?.label?.toLowerCase()))continue;
  const canonical='https://arbetsformedlingen.se/platsbanken/annonser/'+row.id;
  if(row.webpage_url!==canonical||typeof row.application_deadline!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(row.application_deadline))continue;
  // Source timestamps lack a zone. Withdraw at the start of the deadline day
  // rather than inventing a precise end-of-day instant for applicants.
  const expiry=Date.parse(row.application_deadline.slice(0,10)+'T00:00:00Z');
  if(!Number.isFinite(expiry)||expiry<=now||expiry>now+90*86400000)continue;
  const country=row.workplace_address?.country;
  if(country!=='Sverige')continue; // Do not infer the country of abroad listings.
  const clean=v=>typeof v==='string'?v.replace(/[<>\u0000-\u001f]/g,'').trim().slice(0,160):'';
  const employer=clean(row.employer?.name),city=clean(row.workplace_address?.municipality);
  seen.add(row.id);
  items.push({id:'jobtech-'+row.id,title:row.headline.trim(),country:'Suécia',countryCode:'SE',city,languages:['sv'],category:'contratacao',source:'Arbetsförmedlingen JobSearch',sourceUrl:canonical,url:'/oportunidades/ver/?id=jobtech-'+row.id,description:[employer,city,'Suécia'].filter(Boolean).join(' · ')+'. Consulta as condições e a candidatura no anúncio oficial. Título preservado no idioma original.',expiresAt:new Date(expiry).toISOString(),deadlineDate:row.application_deadline.slice(0,10),verified:true,verifiedAt:new Date(now).toISOString()});
 }
 return {enabled:items.length>0,updatedAt:new Date(now).toISOString(),collection:'verified_snapshot',items};
}
