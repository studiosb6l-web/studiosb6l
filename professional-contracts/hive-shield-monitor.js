import {assessRequest} from './hive-shield-defense.js';
// Internal adapter only; no external calls or automatic spending.
export function createShieldMonitor({db,enabled=false}={}){
 return async function observe(signal){
 if(enabled!==true)return {mode:'disabled'};
 const decision=assessRequest(signal);
 const types={rate_limit:'rate_limit',confirmed_attack:'confirmed_attack',confirmed_compromise:'session_compromise',decoy_signal:'decoy_signal'};
 const event=types[decision.reason];
 if(event){
 const expiry=new Date(Date.now()+7*86400000).toISOString();
 await db.prepare('INSERT INTO hive_shield_incidents(id,event_type,action,expires_at) VALUES(?,?,?,?)').bind(crypto.randomUUID(),event,decision.action,expiry).run();
 }
 return {mode:'observe',proposedAction:decision.action};
 };
}
export async function purgeExpiredIncidents(db){
 return db.prepare("DELETE FROM hive_shield_incidents WHERE expires_at <= ?").bind(new Date().toISOString()).run();
}
