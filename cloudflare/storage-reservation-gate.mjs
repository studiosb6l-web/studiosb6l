import {storageCapacity} from './global-storage-ceilings.mjs';
// Internal adapter only. All arguments must come from authenticated server-side
// records. No route is enabled by this module. Reconcile inventory before use.
export async function reserveFundedStorage(db,{id,accountId,bytes,tier,capacity,now=Date.now()}={}){
 if(!db||typeof id!=='string'||!id||typeof accountId!=='string'||!accountId||!Number.isSafeInteger(now)||now<0)return false;
 // Paid storage stays disabled until debit, reservation and reversal controls
 // are integrated atomically. A successful card payment alone is insufficient.
 if(tier!=='free')return false;
 if(!storageCapacity({...capacity,incomingBytes:bytes,tier}))return false;
 if(bytes>100000000)return false;
 // Conservative interim ceiling: at most 70% of verified allowance, capped
 // at 7 decimal GB. The SQL guard also accounts for concurrent reservations.
 const ceiling=Math.min(7000000000,Number(BigInt(capacity.providerAllowanceBytes)*7n/10n));
 // Include reported external usage even if it overlaps the reservation ledger:
 // double counting is preferable to authorizing an uncovered expense.
 const observed=capacity.freeBytes+capacity.paidBytes+capacity.otherBytes;
 if(!Number.isSafeInteger(observed)||bytes>ceiling-observed)return false;
 try{
 const result=await db.prepare("INSERT INTO global_storage_reservations(id,account_id,tier,bytes,state,created_at,payment_ref) SELECT ?,?,'free',?,'pending',?,NULL WHERE (SELECT COALESCE(SUM(bytes),0) FROM global_storage_reservations WHERE account_id=? AND tier='free') <= ? AND (SELECT COALESCE(SUM(bytes),0) FROM global_storage_reservations) <= ?").bind(id,accountId,bytes,now,accountId,100000000-bytes,ceiling-observed-bytes).run();
 return Number(result?.meta?.changes)===1;
 }catch{return false;}
}
