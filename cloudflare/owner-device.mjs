import {ACCOUNT_ORIGIN} from './auth-origins.mjs';
import {hashPassword,verifyPassword} from './password-verifier.mjs';
import {createSessionToken,hashSessionToken,sessionCookie} from './session-tokens.mjs';

const COOKIE='__Host-b6l_owner_device';
const token=/^[A-Za-z0-9_-]{43}$/;
const deviceAge=30*24*60*60;
const sessionAge=900;
const num=(x)=>typeof x==='string'&&x.length<=40?x.replace(/[ .()\-]/g,''):'';
const e164=x=>/^\+[1-9]\d{7,14}$/.test(x);
const enc=new TextEncoder();
const hashPhone=async(env,n)=>{
 const k=await crypto.subtle.importKey('raw',enc.encode(env.OWNER_MFA_ENCRYPTION_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const b=new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode('STUDIOSB6L OWNER PHONE V1\n'+n)));
 return Array.from(b,v=>v.toString(16).padStart(2,'0')).join('');
};
const hashDevice=async(r)=>{
 const values=(r.headers.get('Cookie')??'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(COOKIE+'='));
 if(values.length!==1)return null;
 const value=values[0].slice(COOKIE.length+1);
 return token.test(value)?hashSessionToken(value):null;
};
const phoneError='Escreve o número com o indicativo internacional e escolhe uma palavra-passe de 12 a 128 caracteres.';
const wrong='Não foi possível entrar neste navegador. Confirma os dados ou usa o método de recuperação autorizado.';
const expired='Esta ligação de recuperação já não está disponível.';
const changes=r=>Number(r?.meta?.changes??0);
const ownerSQL=`a.email=? AND a.role='owner' AND a.verified=1 AND a.disabled=0`;
async function reserve(db,now){
 const r=await db.prepare('INSERT INTO owner_auth_limits(scope,used) VALUES(?,1) ON CONFLICT(scope) DO UPDATE SET used=used+1 WHERE owner_auth_limits.used<5').bind('login:'+Math.floor(now/300000)).run();
 return changes(r)===1;
}
const send=(status,body,cookies=[])=>{
 const h=new Headers({'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
 cookies.forEach(c=>h.append('Set-Cookie',c));
 return Response.json(body,{status,headers:h});
};

// Called exclusively within the existing administrator handler, after its
// method, body, origin and rate-limit checks. No transport sends email.
export async function ownerDevice(request,env,data,path,{now=Date.now()}={}){
 if(env.OWNER_DEVICE_ACCESS!=='true'||env.PREVIEW_ISOLATED==='true'||env.STOP_SERVICE==='true'||new URL(request.url).origin!==ACCOUNT_ORIGIN||request.headers.get('Origin')!==ACCOUNT_ORIGIN)return send(404,{error:'Indisponível.'});
 const phone=num(data.phone);
 const password=typeof data.password==='string'?data.password:'';
 if(!e164(phone)||password.length<12||password.length>128||enc.encode(password).length>512)return send(400,{error:phoneError});
 const db=env.DB;
 if(!await reserve(db,now))return send(429,{error:'Aguarda cinco minutos antes de tentar novamente.'});
 if(path==='/api/admin/device/restore'){
  if(typeof data.grant!=='string'||!token.test(data.grant))return send(400,{error:expired});
  const digest=await hashSessionToken(data.grant),account=await db.prepare(`SELECT a.id FROM owner_device_restore g JOIN accounts a ON a.id=g.account_id JOIN owner_mfa m ON m.account_id=a.id WHERE ${ownerSQL} AND g.grant_hash=? AND g.created_at<=? AND g.expires_at>? AND g.consumed_nonce IS NULL`).bind(env.OWNER_EMAIL,digest,now,now).first();
  if(!account)return send(400,{error:expired});
  const [tag,newPass,device,session]=await Promise.all([hashPhone(env,phone),hashPassword(password),createSessionToken(),createSessionToken()]);
  const nonce=crypto.randomUUID(),id=account.id;
  const guard='SELECT 1 FROM owner_device_restore WHERE grant_hash=? AND account_id=? AND consumed_nonce=?';
  const proof=[digest,id,nonce];
  const result=await db.batch([
   db.prepare(`UPDATE owner_device_restore SET consumed_nonce=? WHERE grant_hash=? AND account_id=? AND created_at<=? AND expires_at>? AND consumed_nonce IS NULL AND EXISTS (SELECT 1 FROM accounts a JOIN owner_mfa m ON m.account_id=a.id WHERE a.id=? AND ${ownerSQL})`).bind(nonce,digest,id,now,now,id,env.OWNER_EMAIL),
   db.prepare(`UPDATE accounts SET password_hash=? WHERE id=? AND EXISTS (${guard})`).bind(newPass,id,...proof),
   db.prepare(`DELETE FROM sessions WHERE user_id=? AND EXISTS (${guard})`).bind(id,...proof),
   db.prepare(`INSERT INTO owner_device(account_id,phone_tag,device_hash,expires_at) SELECT ?,?,?,? WHERE EXISTS (${guard}) ON CONFLICT(account_id) DO UPDATE SET phone_tag=excluded.phone_tag,device_hash=excluded.device_hash,expires_at=excluded.expires_at`).bind(id,tag,device.hash,now+deviceAge*1000,...proof),
   db.prepare(`INSERT INTO sessions SELECT ?,?,'owner',1,1,0,? WHERE EXISTS (${guard})`).bind(session.hash,id,now+sessionAge*1000,...proof)
  ]);
  if(changes(result[0])!==1||changes(result[1])!==1||changes(result[3])!==1||changes(result[4])!==1)return send(400,{error:expired});
  return send(200,{success:true},[sessionCookie(session.token,sessionAge),`${COOKIE}=${device.token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${deviceAge}`]);
 }
 if(path!=='/api/admin/device/login')return send(404,{error:'Indisponível.'});
 const device=await hashDevice(request);
 if(!device)return send(401,{error:wrong});
 const tag=await hashPhone(env,phone);
 const where=`${ownerSQL} AND d.phone_tag=? AND d.device_hash=? AND d.expires_at>?`;
 const account=await db.prepare(`SELECT a.id,a.password_hash FROM accounts a JOIN owner_mfa m ON m.account_id=a.id JOIN owner_device d ON d.account_id=a.id WHERE ${where}`).bind(env.OWNER_EMAIL,tag,device,now).first();
 if(!account||!await verifyPassword(password,account.password_hash))return send(401,{error:wrong});
 const session=await createSessionToken();
 const stored=await db.prepare(`INSERT INTO sessions SELECT ?,a.id,'owner',1,1,0,? FROM accounts a JOIN owner_mfa m ON m.account_id=a.id JOIN owner_device d ON d.account_id=a.id WHERE a.id=? AND a.password_hash=? AND ${where}`).bind(session.hash,now+sessionAge*1000,account.id,account.password_hash,env.OWNER_EMAIL,tag,device,now).run();
 return changes(stored)===1?send(200,{success:true},[sessionCookie(session.token,sessionAge)]):send(401,{error:wrong});
}
