import {validateInterestPreferences} from './interest-preferences.mjs';
export async function recordInterestFeedback(db,accountId,topic,feedback){
 if(typeof accountId!=='string'||!accountId||typeof topic!=='string'||!['relevant','irrelevant'].includes(feedback))return false;
 const row=await db.prepare('SELECT preferences_json FROM account_interest_preferences WHERE account_id=?').bind(accountId).first();
 if(!row)return false;
 const preferences=validateInterestPreferences(JSON.parse(row.preferences_json));
 const key=topic.normalize('NFKC').trim().toLowerCase();
 if(!preferences?.researchConsent||!preferences.topics.some(t=>t.toLowerCase()===key))return false;
 const delta=feedback==='relevant'?0.15:-0.15;
 const result=await db.prepare('INSERT INTO account_interest_learning(account_id,topic,weight,updated_at) SELECT account_id,?,?,? FROM account_interest_preferences WHERE account_id=? AND preferences_json=? ON CONFLICT(account_id,topic) DO UPDATE SET weight=max(-1,min(1,account_interest_learning.weight*0.9+excluded.weight)),updated_at=excluded.updated_at').bind(key,delta,Date.now(),accountId,row.preferences_json).run();
 return Number(result.meta?.changes)===1;
}
export async function clearInterestLearning(db,accountId){
 if(typeof accountId!=='string'||!accountId)throw new TypeError('Authenticated account required');
 await db.prepare('DELETE FROM account_interest_learning WHERE account_id=?').bind(accountId).run();
}

export async function readInterestLearning(db,accountId){
 if(typeof accountId!=='string'||!accountId)throw new TypeError('Authenticated account required');
 const row=await db.prepare('SELECT preferences_json FROM account_interest_preferences WHERE account_id=?').bind(accountId).first();
 if(!row)return [];
 const preferences=validateInterestPreferences(JSON.parse(row.preferences_json));
 if(!preferences?.researchConsent)return [];
 const allowed=new Set(preferences.topics.map(t=>t.toLowerCase()));
 const rows=await db.prepare('SELECT topic,weight FROM account_interest_learning WHERE account_id=? AND EXISTS(SELECT 1 FROM account_interest_preferences WHERE account_id=? AND preferences_json=?)').bind(accountId,accountId,row.preferences_json).all();
 return (rows.results??[]).filter(r=>allowed.has(r.topic)&&Number.isFinite(r.weight)&&Math.abs(r.weight)<=1);
}
