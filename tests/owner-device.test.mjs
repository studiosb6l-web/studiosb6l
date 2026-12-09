import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {ownerDevice} from '../cloudflare/owner-device.mjs';
import {ownerAuth} from '../cloudflare/owner-auth.mjs';
import {hashPassword,verifyPassword} from '../cloudflare/password-verifier.mjs';
import {createSessionToken} from '../cloudflare/session-tokens.mjs';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
const owner='studiosb6l@gmail.com', phone='+34123456789', before='fixture-original-password', after='fixture-new-password-1234';
const now=1780000000000;
const restore='/api/admin/device/restore',login='/api/admin/device/login';
function request(path,cookie='',origin=ACCOUNT_ORIGIN){return new Request(ACCOUNT_ORIGIN+path,{method:'POST',headers:{Origin:origin,...(cookie?{Cookie:cookie}:{})}});}
async function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 const root=new URL('../cloudflare/migrations/',import.meta.url);
 for(const p of ['001_sessions','002_accounts','008_owner_mfa'])sql.exec(readFileSync(new URL(p+'.sql',root),'utf8'));
 sql.exec('PRAGMA foreign_keys=ON');
 sql.exec(readFileSync(new URL('../cloudflare/migrations/015_owner_trusted_device.sql',import.meta.url),'utf8'));
 const hash=await hashPassword(before);
 sql.prepare('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)').run('owner',owner,'owner',hash,1,0,now-30000);
 sql.prepare('INSERT INTO owner_mfa VALUES(?,?,?,?,?)').run('owner','fixture-enrolled-seed-placeholder',0,'fixture-existing',now-20000);
 const old=await createSessionToken();
 sql.prepare('INSERT INTO sessions VALUES(?,?,?,?,?,?,?)').run(old.hash,'owner','owner',1,1,0,now+60000);
 const init=await createSessionToken();
 sql.prepare('INSERT INTO owner_device_restore VALUES(?,?,?,?,NULL)').run(init.hash,'owner',now-1000,now+60000);
 const DB={prepare(q){const bound=args=>({first:async()=>sql.prepare(q).get(...args)||null,run:async()=>({meta:{changes:Number(sql.prepare(q).run(...args).changes)}})});return {...bound([]),bind:(...args)=>bound(args)};},async batch(stmts){sql.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 return {sql,init,old,env:{DB,OWNER_EMAIL:owner,OWNER_DEVICE_ACCESS:'true',OWNER_ADMIN_ENABLED:'true',AUTH_RATE_LIMIT:{limit:async()=>({success:true})},OWNER_MFA_ENCRYPTION_KEY:'fixture-only-encryption-key-not-real-1234567890'}};
}
test('owner grant restores one existing account, keeps its original factor, retires old sessions; phone/password needs enrolled browser',async t=>{
 const f=await fixture(t);const data={grant:f.init.token,phone,password:after};
 const r=await ownerDevice(request(restore),f.env,data,restore,{now});assert.equal(r.status,200,await r.clone().text());
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM accounts').get().n,1);
 assert(await verifyPassword(after,f.sql.prepare('SELECT password_hash FROM accounts').get().password_hash));
 assert.equal(f.sql.prepare('SELECT secret_ciphertext FROM owner_mfa').get().secret_ciphertext,'fixture-enrolled-seed-placeholder');
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM sessions WHERE token_hash=?').get(f.old.hash).n,0);
 const c=r.headers.getSetCookie().find(s=>s.startsWith('__Host-b6l_owner_device='));
 assert.match(c,/HttpOnly; Secure; SameSite=Strict/);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM owner_device WHERE phone_tag=?').get(phone).n,0);
 assert.equal((await ownerDevice(request(restore),f.env,data,restore,{now})).status,400);
 assert.equal((await ownerDevice(request(login),f.env,{phone,password:after},login,{now})).status,401);
 const loginResult=await ownerDevice(request(login,c.split(';')[0]),f.env,{phone,password:after},login,{now});
 assert.equal(loginResult.status,200);
 assert.equal((await ownerDevice(request(login,c.split(';')[0]),f.env,{phone,password:before},login,{now})).status,401);
});
test('disabled, foreign origin and expired grant cannot change the account',async t=>{
 const f=await fixture(t),data={grant:f.init.token,phone,password:after};
 assert.equal((await ownerDevice(request(restore),{...f.env,OWNER_DEVICE_ACCESS:'false'},data,restore,{now})).status,404);
 assert.equal((await ownerDevice(request(restore,'','https://foreign.invalid'),f.env,data,restore,{now})).status,404);
 assert.equal((await ownerDevice(request(restore),f.env,data,restore,{now:now+60001})).status,400);
 assert(await verifyPassword(before,f.sql.prepare('SELECT password_hash FROM accounts').get().password_hash));
});

test('the real owner route honours the disabled flag, and posts the device protocol only on the owned origin',async t=>{
 const f=await fixture(t);const data={grant:f.init.token,phone,password:after};
 f.sql.prepare('UPDATE owner_device_restore SET created_at=?,expires_at=?').run(Date.now()-1000,Date.now()+60000);
 const req=(origin=ACCOUNT_ORIGIN)=>new Request(ACCOUNT_ORIGIN+restore,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify(data)});
 assert.equal((await ownerAuth(req(),{...f.env,OWNER_DEVICE_ACCESS:'false'})).status,404);
 assert.equal((await ownerAuth(req('https://www.studiosb6l.com'),f.env)).status,404);
 const ok=await ownerAuth(req(),f.env);assert.equal(ok.status,200,await ok.clone().text());
 assert.equal(ok.headers.getSetCookie().length,2);
});
