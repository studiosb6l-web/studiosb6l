import {SECTORS} from './professional-profile-schema.mjs';
const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const directId=value=>typeof value==='string'&&/^direct:[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
export const canPrepareApplication=(legacyLevel,paidMembership)=>legacyLevel==='master_pro'||
 (paidMembership?.paymentVerified===true&&['MASTER_PRO','PRO_BUSINESS'].includes(paidMembership.plan));

export function buildApplicationDraft(posting,profile,{accountId,recipient,now=Date.now()}={}){
 if(!posting||!profile||!accountId||!directId(posting.id)||posting.ownerAccountId===accountId||
  posting.direct!==true||posting.status!=='verified'||posting.sourceAuthorized!==true||posting.public!==true||
  posting.submitted?.acceptReplies!==true||!Number.isFinite(posting.expiresAt)||posting.expiresAt<=now||
  typeof recipient!=='string'||!recipient.trim())return null;
 const category=Object.hasOwn(SECTORS,profile.kind)?SECTORS[profile.kind]:null;
 const details=(category?.fields||[]).map(field=>{
  const value=profile.details?.[field.id];
  return {id:field.id,label:field.label,value:Array.isArray(value)?value.join(', '):typeof value==='string'?value:''};
 });
 return {
  category:category?.label||'',details,
  title:posting.title,recipient,deadline:new Date(posting.expiresAt).toISOString().slice(0,10),
  name:profile.name||'',country:profile.country||'',city:profile.city||'',
  experience:profile.bio||'',website:profile.website||'',
  message:''
 };
}

export function applicationDraftPage(draft, review=null){
 const field=(id,label,value,max)=>'<label for="'+id+'">'+label+'</label><input name="'+id+'" id="'+id+'" maxlength="'+max+'" value="'+esc(value)+'">';
 const box=(id,label,value,max)=>'<label for="'+id+'">'+label+'</label><textarea id="'+id+'" name="'+id+'" maxlength="'+max+'" rows="5">'+esc(value)+'</textarea>';
 const editable=review?'<form action="/api/profiles/application-send" method="post"><input type="hidden" name="id" value="'+esc(review.id)+'"><input type="hidden" name="expires" value="'+esc(review.expires)+'"><input type="hidden" name="seal" value="'+esc(review.seal)+'"><fieldset><legend>Só estes campos serão enviados</legend>'+
 field('name','Nome profissional',draft.name,120)+box('experience','Experiência relevante (opcional)',draft.experience.slice(0,800),800)+box('message','Mensagem para o organizador','',1400).replace('<textarea','<textarea required')+
 '<label><input type="checkbox" name="confirm" value="yes" required style="width:auto"> Autorizo o envio destes dados, por mensagem interna, ao organizador acima.</label><button type="submit">Autorizar e enviar</button></fieldset></form>':
 '<fieldset><legend>Informação para rever</legend>'+
 field('name','Nome profissional',draft.name,120)+field('country','País',draft.country,100)+field('city','Cidade',draft.city,100)+
 box('experience','Experiência relevante',draft.experience,1000)+field('website','Portefólio (opcional)',draft.website,500)+
 box('message','Mensagem para o organizador',draft.message,1400)+
 (draft.details?.length?'</fieldset><fieldset><legend>'+esc(draft.category)+'</legend>'+
 draft.details.map(item=>box('sector-'+esc(item.id),esc(item.label),item.value,1000)).join(''):'')+'</fieldset>';
 return new Response('<!doctype html><html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Preparar candidatura | STUDIOSB6L</title><style>body{margin:0;padding:24px;background:#0a1019;color:#f4f0e8;font:17px/1.6 system-ui}main{max-width:680px;margin:auto}a,h1{color:#e1bf78}label{display:block;margin-top:12px}input,textarea{width:100%;box-sizing:border-box;font:inherit;padding:9px}fieldset{border:1px solid #75623b;margin:20px 0;padding:14px}</style></head><body><main><a href="/api/profiles/opportunities/page">Voltar às oportunidades</a><h1>Preparar candidatura</h1><p><strong>'+esc(draft.title)+'</strong><br>Organizador: '+esc(draft.recipient)+'<br>Prazo: '+esc(draft.deadline)+'</p><p><strong>Modo de revisão:</strong> '+(review?'Confirma o destinatário e revê o texto. Só enviamos quando autorizares.':'podes editar os dados abaixo. As alterações não são guardadas no perfil e nada é enviado ao organizador.')+'</p>'+editable+'</main></body></html>',{headers:{
  'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow',
  'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action "+(review?"'self'":"'none'")
 }});
}
