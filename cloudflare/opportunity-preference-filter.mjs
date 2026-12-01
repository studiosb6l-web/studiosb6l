import {countryKey,normalize} from './professional-profile-matching.mjs';
const list=v=>Array.isArray(v)?v.filter(x=>typeof x==='string'&&x.trim()).slice(0,30):[];
const language=value=>{
 const key=normalize(value),aliases={portugues:'pt',portuguese:'pt',ingles:'en',english:'en',anglais:'en',espanhol:'es',espanol:'es',spanish:'es',castellano:'es',frances:'fr',french:'fr',francais:'fr',alemao:'de',german:'de',deutsch:'de',italiano:'it',italian:'it'};
 return aliases[key]||key;
};
// Missing source metadata cannot satisfy an explicit filter. These filters only
// narrow eligibility; they never grant a plan, verify a source or send a notice.
export function matchesOpportunityPreferences(item,preferences={}){
 if(!item||!preferences)return false;
 const countries=list(preferences.countries),languages=list(preferences.languages),types=list(preferences.opportunityTypes);
 if(countries.length&&!countries.some(c=>countryKey(c)===countryKey(item.country)))return false;
 const knownLanguages=list(item.languages).map(language);
 if(languages.length&&!languages.some(l=>knownLanguages.includes(language(l))))return false;
 const knownTypes=[item.type,...list(item.opportunityTypes)].filter(v=>typeof v==='string').map(normalize);
 if(types.length&&!types.some(t=>knownTypes.includes(normalize(t))))return false;
 return true;
}
