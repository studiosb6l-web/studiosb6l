import {validateInterestPreferences} from './interest-preferences.mjs';
export async function readInterestPreferences(db,accountId){
 if(typeof accountId!=='string'||!accountId)throw new TypeError('Authenticated account required');
 const row=await db.prepare('SELECT preferences_json FROM account_interest_preferences WHERE account_id=?').bind(accountId).first();
 return row?validateInterestPreferences(JSON.parse(row.preferences_json)):validateInterestPreferences({topics:[],researchConsent:false,notifications:false,frequency:'off'});
}
export async function writeInterestPreferences(db,accountId,input){
 if(typeof accountId!=='string'||!accountId)throw new TypeError('Authenticated account required');
 const preferences=validateInterestPreferences(input);
 if(!preferences)return null;
 const write=db.prepare('INSERT INTO account_interest_preferences(account_id,preferences_json,updated_at) VALUES(?,?,?) ON CONFLICT(account_id) DO UPDATE SET preferences_json=excluded.preferences_json,updated_at=excluded.updated_at').bind(accountId,JSON.stringify(preferences),Date.now());
 // Atomic revocation, retaining still-authorized feedback when only frequency changes.
 const keys=preferences.topics.map(t=>t.toLowerCase());
 const purge=preferences.learningConsent&&keys.length?db.prepare('DELETE FROM account_interest_learning WHERE account_id=? AND topic NOT IN ('+keys.map(()=>'?').join(',')+')').bind(accountId,...keys):db.prepare('DELETE FROM account_interest_learning WHERE account_id=?').bind(accountId);
 await db.batch([write,purge]);
 return preferences;
}
