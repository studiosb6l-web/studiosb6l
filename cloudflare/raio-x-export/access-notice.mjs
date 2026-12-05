import {planMediaUse} from './studio-allowance.mjs';
const notice = {
 rx:'Para usares o Raio-X privado, precisas de uma subscrição ativa do PRO Intermédio (MP3) ou do PRO Business (WAV).',
 studio_finalize:'Para gravares no Estúdio de Gravação, precisas de uma subscrição ativa do PRO Business.',
};
// Only call on entry to a private tool, using a fresh, server-verified session.
// Format selection is not part of this access check and must be enforced separately.
export function privateToolAccess({action, ...verified}) {
 if(!Object.hasOwn(notice,action)) return {allowed:false};
 const candidates=action==='rx'?['mp3','wav']:[undefined];
 const allowed=candidates.some(format=>planMediaUse({...verified,action,format}).ok);
 return allowed?{allowed:true}:{allowed:false,message:notice[action]};
}
