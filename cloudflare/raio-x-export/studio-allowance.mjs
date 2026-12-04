import {planExport,consumeSQL} from './quota.mjs';
// Private draft. Both handlers must use the SAME DB/table and canonical quota
// window from the verified account. The request must not supply entitlement.
export function planMediaUse({action,format,...verified}){
 if(action==='rx')return planExport({...verified,format});
 if(action!=='studio_finalize'||format!==undefined)return {ok:false,reason:'invalid_action'};
 // Reuse the same proof checks; only Business can pass the WAV gate.
 return planExport({...verified,format:'wav'});
}
export async function consumeMediaUse(db, input) {
 const d=planMediaUse(input);
 if(!d.ok)return d;
 const row=await db.prepare(consumeSQL).bind(d.accountId,d.periodStart,d.periodEnd).first();
 return row?{ok:true,remaining:d.limit-row.used}:{ok:false,reason:'quota_exhausted'};
}
