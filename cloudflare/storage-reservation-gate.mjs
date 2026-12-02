import {storageCapacity} from './global-storage-ceilings.mjs';
import {storagePaymentEligible} from './storage-payment-policy.mjs';
// Internal adapter only. All arguments must come from authenticated server-side
// records. No route is enabled by this module. Reconcile inventory before use.
export async function reserveFundedStorage(db,{id,accountId,bytes,tier,quote,payment,capacity,now=Date.now()}={}){
 if(!db||typeof id!=='string'||!id||typeof accountId!=='string'||!accountId||!Number.isSafeInteger(now)||now<0)return false;
 if(!storageCapacity({...capacity,incomingBytes:bytes,tier}))return false;
 if(tier==='paid'&&(!storagePaymentEligible({payment,quote,accountId,now})||quote.bytes!==bytes))return false;
 if(tier==='free'&&bytes>100000000)return false;
 const ref=tier==='paid'?payment.id:null;
 try{
 const result=await db.prepare("INSERT INTO global_storage_reservations(id,account_id,tier,bytes,state,created_at,payment_ref) SELECT ?,?,?,?,'pending',?,? WHERE (? <> 'free' OR (SELECT COALESCE(SUM(bytes),0) FROM global_storage_reservations WHERE account_id=? AND tier='free') <= ?) AND (SELECT COALESCE(SUM(bytes),0) FROM global_storage_reservations) <= ?").bind(id,accountId,tier,bytes,now,ref,tier,accountId,100000000-bytes,Math.min(9000000000,capacity.providerAllowanceBytes-1000000000)-bytes).run();
 return Number(result?.meta?.changes)===1;
 }catch{return false;}
}
