// A conservative local operation cap; this does not certify account-wide provider usage.
// Attempts consume budget, including uncertain R2 operations. Never refund on failure.
export async function reserveArtistTrackOperation(db,now=Date.now()){
 if(!db||!Number.isSafeInteger(now)||now<0)return false;
 const day=Math.floor(now/86400000);
 const result=await db.prepare('INSERT INTO artist_track_operation_budget(day,attempts) VALUES(?,1) ON CONFLICT(day) DO UPDATE SET attempts=attempts+1 WHERE attempts<100').bind(day).run();
 return Number(result?.meta?.changes)===1;
}
