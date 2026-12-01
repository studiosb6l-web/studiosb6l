// Atomic D1 reservation. Requires reviewed schema and explicit operator byte budget.
// Pending reservations count against both limits until storage deletion is confirmed.
export async function reserveArtistTrack(db,account,{id,bytes,maxBytes,now=Date.now()}){
 if(!db||!account?.accountId||![5,49].includes(account.limit)||typeof id!=='string'||!Number.isSafeInteger(bytes)||bytes<1||bytes>20000000||!Number.isSafeInteger(maxBytes)||maxBytes<bytes)return false;
 const result=await db.prepare("INSERT INTO artist_track_reservations(id,account_id,bytes,state,created_at) SELECT ?,?,?,'pending',? WHERE (SELECT COUNT(*) FROM artist_track_reservations WHERE account_id=?)<? AND (SELECT COALESCE(SUM(bytes),0) FROM artist_track_reservations)<=? AND (SELECT COUNT(*) FROM artist_track_reservations WHERE state='pending')<2").bind(id,account.accountId,bytes,now,account.accountId,account.limit,maxBytes-bytes).run();
 return Number(result?.meta?.changes)===1;
}
