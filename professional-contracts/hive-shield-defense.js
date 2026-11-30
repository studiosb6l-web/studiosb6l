// Defensive policy only. Signals must be computed from trusted internal telemetry.
export function assessRequest({requestsInWindow,limit,verifiedAttack=false,compromisedSession=false,decoyTriggered=false}={}){
 if(compromisedSession===true)return {action:'revoke_session',reason:'confirmed_compromise'};
 if(verifiedAttack===true)return {action:'deny_request',reason:'confirmed_attack'};
 if(!Number.isSafeInteger(requestsInWindow)||requestsInWindow<0||!Number.isSafeInteger(limit)||limit<1)return {action:'review',reason:'unknown_telemetry'};
 if(requestsInWindow>limit)return {action:'throttle',status:429,reason:'rate_limit'};
 if(decoyTriggered===true)return {action:'review',reason:'decoy_signal'};
 return {action:'allow'};
}
// Use atomic rate counters, short retention and redacted audit records in the deployment adapter.
// Never retaliate, execute remote code, or collect credentials in decoys.
