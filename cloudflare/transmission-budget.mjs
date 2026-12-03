// Internal policy: inputs must come from trusted membership and usage storage.
import {canAttend, attendanceLimits, LIMITS} from './ambassador-session-policy.mjs';
export function transmissionBudget(membership, now=Date.now()) {
 const limits=attendanceLimits(membership,now);
 return Object.freeze({...limits,minutes:limits.monthly*(LIMITS.durationMs/60000)});
}
export function canReserveTransmission({membership,role,minutes,usedMinutes,reservedMinutes,monthlySessions,hostBudgetAvailable},now=Date.now()) {
 if(!canAttend(membership,now)||!['host','attendee'].includes(role))return false;
 if(!Number.isSafeInteger(minutes)||minutes<=0||minutes>LIMITS.durationMs/60000)return false;
 // The trainer allowance is independent and comes from the trusted global capacity adapter.
 if(role==='host')return hostBudgetAvailable===true;
 const budget=transmissionBudget(membership,now);
 if(![usedMinutes,reservedMinutes,monthlySessions].every(Number.isSafeInteger))return false;
 return usedMinutes>=0&&reservedMinutes>=0&&monthlySessions>=0
 &&usedMinutes+reservedMinutes+minutes<=budget.minutes&&monthlySessions<budget.monthly;
}
// UTC periods are server-derived; ISO weeks must not reset on a month boundary.
export function transmissionPeriods(now=Date.now()) {
 if(!Number.isSafeInteger(now)||now<0)throw new TypeError('Invalid server time');
 const date=new Date(now);
 if(!Number.isFinite(date.getTime()))throw new TypeError('Invalid server time');
 const month=date.toISOString().slice(0,7);
 date.setUTCHours(0,0,0,0);
 date.setUTCDate(date.getUTCDate()-((date.getUTCDay()+6)%7));
 return {month,week:date.toISOString().slice(0,10)};
}
