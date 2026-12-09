import {resolveSession} from './session-guard.mjs';
import {authorize} from './authorization-policy.mjs';
import {checkAuthRate} from './auth-readiness.mjs';
import {trustedAuthOrigin} from './auth-origins.mjs';

export const textClassesEnabled=env=>env?.TEXT_CLASSES_ENABLED==='true'&&env?.PAID_SUBSCRIPTIONS_VERIFIED==='true'&&env?.TEXT_CLASSES_CAPACITY_VERIFIED==='true'
 &&env?.STOP_SERVICE!=='true'&&env?.PREVIEW_ISOLATED!=='true'&&!!env?.DB;
const id=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const field=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max&&!v.includes('\0')?v.trim():null;
const trainerAt='SELECT account_id FROM text_class_active_trainers WHERE account_id=? AND approved_at<=?';
const learnerAt='SELECT account_id FROM text_class_eligible_entitlements WHERE account_id=? AND verified_at<=? AND paid_until>?';
const targetAt='SELECT account_id FROM text_class_eligible_entitlements WHERE account_id=p.account_id AND verified_at<=? AND paid_until>?';
const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers:{
 'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
}});
const unavailable=()=>reply(503,{error:'As aulas por texto ainda não estão disponíveis.'});
const denied=()=>reply(403,{error:'Ação indisponível para esta conta, turma ou limite.'});

async function readJson(request){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return null;
 const reader=request.body?.getReader();
 if(!reader)return null;
 const decoder=new TextDecoder('utf-8',{fatal:true});
 let size=0,raw='';
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>24000){await reader.cancel();return null;}
   raw+=decoder.decode(value,{stream:true});
  }
  const value=JSON.parse(raw+decoder.decode());
  return value&&typeof value==='object'&&!Array.isArray(value)?value:null;
 }catch{return null;}
}

export async function textClassesApi(request,env={}, {statusOnly=false}={}){
 if(!textClassesEnabled(env))return unavailable();
 if(statusOnly&&request.method!=='GET')return reply(405,{error:'Método indisponível.'});
 if(!['GET','POST'].includes(request.method))return reply(405,{error:'Método indisponível.'});
 const url=new URL(request.url),origin=request.headers.get('Origin');
 if((origin&&(!trustedAuthOrigin(origin)||origin!==url.origin))||(request.method==='POST'&&!origin))return denied();
 const rate=await checkAuthRate(request,env);
 if(rate)return reply(rate,{error:'Tenta novamente mais tarde.'});
 const session=await resolveSession(request,env);
 if(!authorize(session,'profile:read'))return reply(401,{error:'Inicia sessão para continuar.'});
 const uid=session.userId,db=env.DB,now=Date.now(),date=new Date(now),month=Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),1);
 try{
  const actor=await db.prepare('SELECT id FROM accounts WHERE id=? AND verified=1 AND disabled=0 AND role=?').bind(uid,session.role).first();
  if(!actor)return denied();
  const teacher=Boolean(await db.prepare(trainerAt).bind(uid,now).first());
  const learner=Boolean(await db.prepare(learnerAt).bind(uid,now,now).first());
  if(!teacher&&!learner)return denied();
  if(statusOnly)return reply(200,{success:true});
  if(request.method==='GET'){
   const profile=learner?await db.prepare('SELECT id FROM professional_profiles WHERE account_id=? AND blocked=0 LIMIT 1').bind(uid).first():null;
   const modules=teacher?await db.prepare('SELECT id,title,lesson,exercise FROM text_class_lessons WHERE trainer_id=? ORDER BY created_at DESC LIMIT 10').bind(uid).all():null;
   const received=learner?await db.prepare(`SELECT a.id,l.title,l.lesson,l.exercise,a.answer,a.feedback FROM text_class_assignments a
    JOIN text_class_lessons l ON l.id=a.lesson_id JOIN text_class_active_trainers t ON t.account_id=l.trainer_id
    WHERE a.learner_id=? AND a.revoked_at IS NULL AND t.approved_at<=?
    AND EXISTS(${learnerAt}) ORDER BY a.assigned_at DESC LIMIT 24`).bind(uid,now,uid,now,now).all():null;
   const review=teacher?await db.prepare(`SELECT a.id,l.title,a.answer,a.feedback,pf.id AS profileId FROM text_class_assignments a JOIN text_class_lessons l ON l.id=a.lesson_id
    LEFT JOIN professional_profiles pf ON pf.account_id=a.learner_id AND pf.blocked=0
    WHERE l.trainer_id=? AND a.revoked_at IS NULL AND EXISTS(SELECT 1 FROM text_class_eligible_entitlements e WHERE e.account_id=a.learner_id AND e.verified_at<=? AND e.paid_until>?)
    AND EXISTS(${trainerAt})
    ORDER BY a.assigned_at DESC LIMIT 50`).bind(uid,now,now,uid,now).all():null;
   return reply(200,{success:true,teacher,learner,profileId:profile?.id||null,modules:modules?.results||[],received:received?.results||[],review:review?.results||[]});
  }
  const data=await readJson(request);
  if(!data)return reply(400,{error:'Pedido inválido.'});
  let result;
  if(data.action==='create'&&teacher){
   const title=field(data.title,100),lesson=field(data.lesson,4000),exercise=field(data.exercise,2000);
   if(!title||!lesson||!exercise)return reply(400,{error:'Preenche o título, a lição e o exercício dentro dos limites.'});
   result=await db.prepare(`INSERT INTO text_class_lessons SELECT ?,?,?,?,?,?
    WHERE EXISTS(${trainerAt}) AND (SELECT COUNT(*) FROM text_class_lessons WHERE trainer_id=?)<10
    AND (SELECT COUNT(*) FROM text_class_lessons)<40`).bind(crypto.randomUUID(),uid,title,lesson,exercise,now,uid,now,uid).run();
  }else if(data.action==='assign'&&teacher&&id(data.lessonId)&&id(data.profileId)){
   result=await db.prepare(`INSERT INTO text_class_assignments(id,lesson_id,learner_id,assigned_at)
    SELECT ?,l.id,p.account_id,? FROM text_class_lessons l JOIN professional_profiles p ON p.id=?
    WHERE l.id=? AND l.trainer_id=? AND p.account_id<>? AND p.blocked=0
    AND EXISTS(${trainerAt}) AND EXISTS(${targetAt})
    AND (SELECT COUNT(*) FROM text_class_assignments WHERE learner_id=p.account_id AND assigned_at>=?)<4
    AND (SELECT COUNT(*) FROM text_class_assignments WHERE lesson_id=l.id AND revoked_at IS NULL)<10
    AND (SELECT COUNT(*) FROM text_class_assignments WHERE assigned_at>=?)<100
    AND (SELECT COUNT(*) FROM text_class_assignments)<400
    ON CONFLICT(lesson_id,learner_id) DO NOTHING`).bind(crypto.randomUUID(),now,data.profileId,data.lessonId,uid,uid,uid,now,now,now,month,month).run();
  }else if(data.action==='answer'&&learner&&id(data.assignmentId)){
   const answer=field(data.answer,2000);
   if(!answer)return reply(400,{error:'Escreve uma resposta até 2.000 caracteres.'});
   result=await db.prepare(`UPDATE text_class_assignments SET answer=? WHERE id=? AND learner_id=? AND answer IS NULL AND revoked_at IS NULL AND EXISTS(${learnerAt})
    AND EXISTS(SELECT 1 FROM text_class_lessons l JOIN text_class_active_trainers t ON t.account_id=l.trainer_id WHERE l.id=lesson_id AND t.approved_at<=?)`)
    .bind(answer,data.assignmentId,uid,uid,now,now,now).run();
  }else if(data.action==='feedback'&&teacher&&id(data.assignmentId)){
   const feedback=field(data.feedback,2000);
   if(!feedback)return reply(400,{error:'Escreve uma correção até 2.000 caracteres.'});
   result=await db.prepare(`UPDATE text_class_assignments SET feedback=? WHERE id=? AND answer IS NOT NULL AND feedback IS NULL AND revoked_at IS NULL
    AND EXISTS(${trainerAt}) AND EXISTS(SELECT 1 FROM text_class_lessons l WHERE l.id=lesson_id AND l.trainer_id=?)
    AND EXISTS(SELECT 1 FROM text_class_eligible_entitlements p WHERE p.account_id=learner_id AND p.verified_at<=? AND p.paid_until>?)`)
    .bind(feedback,data.assignmentId,uid,now,uid,now,now).run();
  }else if(data.action==='revoke'&&teacher&&id(data.assignmentId)){
   result=await db.prepare(`UPDATE text_class_assignments SET revoked_at=? WHERE id=? AND revoked_at IS NULL
    AND EXISTS(${trainerAt}) AND EXISTS(SELECT 1 FROM text_class_lessons l WHERE l.id=lesson_id AND l.trainer_id=?)`).bind(now,data.assignmentId,uid,now,uid).run();
  }else return denied();
  return Number(result?.meta?.changes)===1?reply(200,{success:true}):denied();
 }catch{return unavailable();}
}
