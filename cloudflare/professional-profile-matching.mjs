import {SECTORS} from './professional-profile-schema.mjs';
export const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export const countryKey=value=>{const n=normalize(value);const aliases={portugal:'pt',espanha:'es',espana:'es',spain:'es',franca:'fr',france:'fr',frankreich:'fr',alemanha:'de',germany:'de',deutschland:'de',brasil:'br',brazil:'br',italia:'it',italy:'it','reino unido':'gb','united kingdom':'gb',uk:'gb','estados unidos':'us','united states':'us',usa:'us',suecia:'se',sweden:'se',sverige:'se',suede:'se',schweden:'se',canada:'ca',japao:'jp',japan:'jp',china:'cn'};return Object.hasOwn(aliases,n)?aliases[n]:n;};
const list=v=>(Array.isArray(v)?v:[]).map(normalize).filter(Boolean);
const common=(a,b)=>list(a).filter(x=>list(b).includes(x));
export function effectiveProfilePlan(entitlement,now=Date.now()){
 // Canonical records are built only by the server's paid-membership store.
 if(entitlement?.paymentVerified===true&&entitlement.disabled===false&&Number.isFinite(entitlement.paidUntil)&&entitlement.paidUntil>now){
  if(entitlement.plan==='PRO_BUSINESS')return 'master_pro';
  if(entitlement.plan==='PRO'||entitlement.plan==='MASTER_PRO')return 'pro';
 }
 if(!entitlement||!Number.isFinite(entitlement.verified_at)||entitlement.verified_at<=0||entitlement.verified_at>now||!Number.isFinite(entitlement.expires_at)||entitlement.expires_at<=now||entitlement.revoked_at||typeof entitlement.provider_reference!=='string'||!entitlement.provider_reference.trim())return 'free';
 if(['master_pro_monthly','master_pro_annual'].includes(entitlement.plan))return 'master_pro';
 return ['pro_monthly','pro_annual'].includes(entitlement.plan)?'pro':'free';
}
export function matchProfessionalProfiles(viewer,candidate,{plan='free'}={}){
 if(!viewer||!candidate||viewer.id===candidate.id||!Object.hasOwn(SECTORS,viewer.kind)||!Object.hasOwn(SECTORS,candidate.kind)||!viewer.publishConsent||!candidate.publishConsent||!viewer.matchingConsent||!candidate.matchingConsent)return null;
 const needed=common(viewer.seeking,candidate.services),offered=common(viewer.services,candidate.seeking);if(!needed.length&&!offered.length)return null;
 const country=countryKey(viewer.country)===countryKey(candidate.country),city=country&&normalize(viewer.city)===normalize(candidate.city);
 const remote=viewer.workMode!=='onsite'&&candidate.workMode!=='onsite';
 if(!['pro','master_pro'].includes(plan)&&!country)return null;if(!country&&!remote)return null;
 const vi=viewer.details?.instruments||viewer.details?.disciplines,ci=candidate.details?.instruments||candidate.details?.disciplines;
 if([...needed,...offered].includes('teaching')&&list(vi).length&&list(ci).length&&!common(vi,ci).length)return null;
 let score=50+(country?15:0)+(city?10:0);const reasons=[needed.length?'Serviço procurado disponível':'Oportunidade para o teu serviço',country?'Mesmo país':'Colaboração à distância'];
 if(['pro','master_pro'].includes(plan)){
  for(const key of ['instruments','genres','languages','formats','styles','mediums'])if(common(viewer.details?.[key],candidate.details?.[key]).length){score+=5;reasons.push({instruments:'Instrumentos compatíveis',genres:'Géneros compatíveis',languages:'Idiomas compatíveis',formats:'Formatos compatíveis',styles:'Estilos de dança compatíveis',mediums:'Áreas de interpretação compatíveis'}[key]);}
  if(candidate.available){score+=5;reasons.push('Disponibilidade indicada');}
 }
 return{score:Math.min(100,score),needed,offered,reasons};
}
export function rankProfessionalProfiles(viewer,candidates,{plan='free'}={}){
 return candidates.map(c=>({profile:c,match:matchProfessionalProfiles(viewer,c,{plan})})).filter(x=>x.match).sort((a,b)=>b.match.score-a.match.score||a.profile.id.localeCompare(b.profile.id)).slice(0,['pro','master_pro'].includes(plan)?30:3);
}
