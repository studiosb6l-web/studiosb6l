import {transmissionPeriods} from './transmission-budget.mjs';

// Call within the admission transaction before inserting a new distinct session.
// Reconnection must reuse the existing admission; it is not a new session.
export async function transmissionSessionCounts(db,accountId,now=Date.now()){
 if(!db?.prepare||typeof accountId!=='string'||!accountId)throw new TypeError('Invalid quota subject');
 const {month,week}=transmissionPeriods(now);
 const monthFrom=Date.parse(month+'-01T00:00:00Z'),weekFrom=Date.parse(week+'T00:00:00Z');
 const floor=Math.min(monthFrom,weekFrom);
 // A room is counted at most once per account, at the room start for its host
 // and at first admission for an attendee. Do not count future records.
 const row=await db.prepare(`WITH sessions AS (
  SELECT id AS room_id,started_at AS first_at FROM transmission_rooms
  WHERE host_account_id=? AND started_at BETWEEN ? AND ?
  UNION ALL
  SELECT a.transmission_id AS room_id,MIN(a.joined_at) AS first_at FROM transmission_attendance a
  JOIN transmission_rooms r ON r.id=a.transmission_id
  WHERE a.account_id=? AND r.host_account_id<>a.account_id AND a.joined_at<=?
  GROUP BY a.transmission_id HAVING MIN(a.joined_at)>=?
 )
 SELECT COUNT(CASE WHEN first_at>=? THEN 1 END) AS monthly,
 COUNT(CASE WHEN first_at>=? THEN 1 END) AS weekly FROM sessions`)
 .bind(accountId,floor,now,accountId,now,floor,monthFrom,weekFrom).first();
 if(!row||![row.monthly,row.weekly].every(v=>Number.isSafeInteger(v)&&v>=0))throw new Error('Session quota unavailable');
 return {monthlySessions:row.monthly,weeklySessions:row.weekly};
}
