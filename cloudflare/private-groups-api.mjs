import {resolveSession} from './session-guard.mjs';
import {authorize} from './authorization-policy.mjs';
import {checkAuthRate} from './auth-readiness.mjs';
import {trustedAuthOrigin,authResponseOrigin} from './auth-origins.mjs';

export const groupsEnabled=env=>env.PRIVATE_GROUPS_ENABLED==='true'&&env.PRIVATE_INBOX_ENABLED==='true'&&env.STOP_SERVICE!=='true'&&env.PREVIEW_ISOLATED!=='true'&&Boolean(env.DB);
const CATEGORIES=new Set(['classes','teachers','professionals']);
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const isId=x=>typeof x==='string'&&UUID.test(x);
const text=(x,max)=>typeof x==='string'&&x.trim()&&x.trim().length<=max?x.trim():'';
const DAY=86400000, INVITE=14*DAY, MAX_PEOPLE=12;
const changes=r=>Number(r?.meta?.changes||0);

async function json(request){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return null;
 const rd=request.body?.getReader();if(!rd)return null;
 try{const decoder=new TextDecoder('utf-8',{fatal:true});let n=0,s='';
  for(;;){const {done,value}=await rd.read();if(done)break;n+=value.byteLength;if(n>9000){await rd.cancel();return null;}s+=decoder.decode(value,{stream:true});}
  const parsed=JSON.parse(s+decoder.decode());return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:null;
 }catch{return null;}
}

export async function privateGroupsApi(request,env){
 const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers:{
  'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
  'Access-Control-Allow-Origin':authResponseOrigin(request),'Access-Control-Allow-Credentials':'true','Vary':'Origin'
 }});
 if(!groupsEnabled(env))return reply(503,{error:'Grupos privados em preparação.'});
 if(!['GET','POST'].includes(request.method))return reply(405,{error:'Método indisponível.'});
 if(request.method==='POST'&&!trustedAuthOrigin(request.headers.get('Origin')))return reply(403,{error:'Pedido não autorizado.'});
 const rate=await checkAuthRate(request,env);if(rate)return reply(rate,{error:'Aguarda antes de tentar novamente.'});
 const session=await resolveSession(request,env);if(!authorize(session,'profile:read'))return reply(401,{error:'Inicia sessão para usar os grupos.'});
 const db=env.DB,user=session.userId,now=Date.now(),cutoff=now-INVITE,path=new URL(request.url).pathname;
 const run=(q,...a)=>db.prepare(q).bind(...a).run(), one=(q,...a)=>db.prepare(q).bind(...a).first(), all=async(q,...a)=>(await db.prepare(q).bind(...a).all()).results||[];
 const reserve=async(action,cap)=>{
  const day=new Date().toISOString().slice(0,10);
  return changes(await run('INSERT INTO private_group_usage(scope,used) VALUES(?,1) ON CONFLICT(scope) DO UPDATE SET used=used+1 WHERE used<?',day+':'+user+':'+action,cap))===1;
 };
 try{
  if(!await one('SELECT id FROM accounts WHERE id=? AND verified=1 AND disabled=0',user))return reply(401,{error:'Conta verificada necessária.'});
  if(request.method==='GET'){
   if(path==='/api/groups'){
    const groups=await all("SELECT g.id,g.title,g.category,g.owner_id=? AS isOwner,p.status FROM private_groups g JOIN private_group_participants p ON p.group_id=g.id WHERE p.account_id=? AND g.closed_at IS NULL AND (p.status='active' OR (p.status='pending' AND p.invited_at>=?)) AND (p.status='active' OR NOT EXISTS(SELECT 1 FROM inbox_blocks WHERE (account_id=? AND blocked_id=g.owner_id) OR (account_id=g.owner_id AND blocked_id=?))) ORDER BY g.created_at DESC LIMIT 50",user,user,cutoff,user,user);
    const canCreate=Boolean(await one('SELECT id FROM professional_profiles WHERE account_id=? AND blocked=0 LIMIT 1',user));
    return reply(200,{groups,canCreate});
   }
   if(path==='/api/groups/contacts'){
    const contacts=await all(`SELECT pr.id,COALESCE(json_extract(pr.data,'$.name'),'Perfil') AS name,MAX(m.created_at) AS recent
      FROM inbox_messages m JOIN professional_profiles pr ON pr.account_id=CASE WHEN m.sender_id=? THEN m.recipient_id ELSE m.sender_id END
      JOIN accounts a ON a.id=pr.account_id AND a.verified=1 AND a.disabled=0
      JOIN inbox_preferences pref ON pref.account_id=pr.account_id AND pref.receive_messages=1
      WHERE (m.sender_id=? OR m.recipient_id=?) AND pr.blocked=0
      AND NOT EXISTS(SELECT 1 FROM inbox_blocks WHERE (account_id=? AND blocked_id=pr.account_id) OR (account_id=pr.account_id AND blocked_id=?))
      GROUP BY pr.id ORDER BY recent DESC LIMIT 50`,user,user,user,user,user);
    return reply(200,{contacts:contacts.map(({id,name})=>({id,name}))});
   }
   const m=path.match(/^\/api\/groups\/([a-f0-9-]+)\/posts$/i);
   if(m&&isId(m[1])){
    const g=await one("SELECT g.id,g.owner_id,p.start_seq FROM private_groups g JOIN private_group_participants p ON p.group_id=g.id WHERE g.id=? AND g.closed_at IS NULL AND p.account_id=? AND p.status='active'",m[1],user);
    if(!g)return reply(404,{error:'Grupo indisponível.'});
    const posts=await all(`SELECT post.seq,post.body,post.created_at,post.author_id=? AS mine,COALESCE((SELECT json_extract(pr.data,'$.name') FROM professional_profiles pr WHERE pr.account_id=post.author_id AND pr.blocked=0 LIMIT 1),'Participante') AS sender
     FROM private_group_posts post WHERE post.group_id=? AND post.seq>? AND EXISTS(SELECT 1 FROM private_group_participants live JOIN private_groups grp ON grp.id=live.group_id WHERE live.group_id=post.group_id AND live.account_id=? AND live.status='active' AND grp.closed_at IS NULL)
     AND NOT EXISTS(SELECT 1 FROM inbox_blocks WHERE (account_id=? AND blocked_id=post.author_id) OR (account_id=post.author_id AND blocked_id=?)) ORDER BY post.seq DESC LIMIT 75`,user,g.id,g.start_seq,user,user,user);
    return reply(200,{posts:posts.reverse()});
   }
   if(path==='/api/groups/admin/reports'){
    if(!authorize(session,'applications:review'))return reply(403,{error:'Moderação reservada.'});
    return reply(200,{reports:await all('SELECT r.post_seq,r.reason,r.created_at,p.group_id,p.body FROM private_group_reports r JOIN private_group_posts p ON p.seq=r.post_seq ORDER BY r.created_at DESC LIMIT 50')});
   }
   return reply(404,{error:'Pedido desconhecido.'});
  }
  const b=await json(request);if(!b)return reply(400,{error:'Pedido inválido.'});
  if(path==='/api/groups/create'){
   const title=text(b.title,80);
   if(!title||!CATEGORIES.has(b.category))return reply(400,{error:'Indica o nome e a categoria do grupo.'});
   if(!await one('SELECT id FROM professional_profiles WHERE account_id=? AND blocked=0 LIMIT 1',user))return reply(403,{error:'É preciso um perfil profissional ativo.'});
   if(!await reserve('create',5))return reply(429,{error:'Limite diário de criação atingido.'});
   const id=crypto.randomUUID();
   const rs=await db.batch([
    db.prepare('INSERT INTO private_groups(id,owner_id,title,category,created_at) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM private_groups WHERE owner_id=? AND closed_at IS NULL)<5 AND (SELECT COUNT(*) FROM private_groups)<1000').bind(id,user,title,b.category,now,user),
    db.prepare("INSERT INTO private_group_participants(group_id,account_id,status,invited_at) SELECT id,?,'active',? FROM private_groups WHERE id=?").bind(user,now,id)
   ]);
   return changes(rs[1])===1?reply(201,{id}):reply(409,{error:'Já atingiste o limite de grupos ativos.'});
  }
  const m=path.match(/^\/api\/groups\/([a-f0-9-]+)\/(invite|accept|decline|leave|close|posts|report)$/i);
  if(!m||!isId(m[1]))return reply(404,{error:'Grupo indisponível.'});
  const [id,action]=m.slice(1);
  const g=await one("SELECT g.id,g.owner_id,p.status,p.invited_at FROM private_groups g JOIN private_group_participants p ON p.group_id=g.id WHERE g.id=? AND g.closed_at IS NULL AND p.account_id=? AND (p.status='active' OR (p.status='pending' AND p.invited_at>=?))",id,user,cutoff);
  if(!g)return reply(404,{error:'Grupo indisponível.'});
  if(action==='invite'){
   if(g.owner_id!==user)return reply(403,{error:'Só quem criou o grupo pode convidar.'});
   if(!isId(b.profileId))return reply(400,{error:'Escolhe um perfil.'});
   if(!await reserve('invite',12))return reply(429,{error:'Limite diário de convites atingido.'});
   const r=await run(`INSERT INTO private_group_participants(group_id,account_id,status,invited_at)
    SELECT g.id,pr.account_id,'pending',? FROM private_groups g JOIN professional_profiles pr ON pr.id=? AND pr.blocked=0 JOIN accounts a ON a.id=pr.account_id AND a.verified=1 AND a.disabled=0
    WHERE g.id=? AND g.owner_id=? AND g.closed_at IS NULL AND pr.account_id<>?
    AND EXISTS(SELECT 1 FROM inbox_preferences WHERE account_id=pr.account_id AND receive_messages=1)
    AND NOT EXISTS(SELECT 1 FROM inbox_blocks WHERE (account_id=? AND blocked_id=pr.account_id) OR (account_id=pr.account_id AND blocked_id=?))
    AND (SELECT COUNT(*) FROM private_group_participants p WHERE p.group_id=g.id AND (p.status='active' OR (p.status='pending' AND p.invited_at>=?)))<?
    ON CONFLICT(group_id,account_id) DO NOTHING`,now,b.profileId,id,user,user,user,user,cutoff,MAX_PEOPLE);
   return changes(r)===1?reply(201,{success:true}):reply(409,{error:'Não foi possível convidar esse perfil. Confirma que aceita mensagens e que há lugar.'});
  }
  if(action==='accept'||action==='decline'){
   if(g.status!=='pending')return reply(409,{error:'Não há convite pendente.'});
   let r;
   if(action==='accept'){
    r=await run(`UPDATE private_group_participants SET status='active',start_seq=COALESCE((SELECT MAX(seq) FROM private_group_posts WHERE group_id=?),0)
      WHERE group_id=? AND account_id=? AND status='pending' AND invited_at>=?
      AND EXISTS(SELECT 1 FROM private_groups WHERE id=? AND closed_at IS NULL)
      AND EXISTS(SELECT 1 FROM inbox_preferences WHERE account_id=? AND receive_messages=1)
      AND NOT EXISTS(SELECT 1 FROM inbox_blocks WHERE (account_id=? AND blocked_id=?) OR (account_id=? AND blocked_id=?))`,id,id,user,cutoff,id,user,user,g.owner_id,g.owner_id,user);
   }else r=await run("UPDATE private_group_participants SET status='declined' WHERE group_id=? AND account_id=? AND status='pending'",id,user);
   return changes(r)===1?reply(200,{success:true}):reply(409,{error:'O convite expirou ou deixou de estar disponível. Para aceitar, permite receber mensagens.'});
  }
  if(g.status!=='active')return reply(404,{error:'Aceita o convite primeiro.'});
  if(action==='leave'){
   if(g.owner_id===user)return reply(409,{error:'Quem criou o grupo pode encerrá-lo.'});
   return reply(200,{success:changes(await run("UPDATE private_group_participants SET status='left' WHERE group_id=? AND account_id=? AND status='active'",id,user))===1});
  }
  if(action==='close'){
   if(g.owner_id!==user)return reply(403,{error:'Só quem criou o grupo pode encerrá-lo.'});
   return reply(200,{success:changes(await run('UPDATE private_groups SET closed_at=? WHERE id=? AND owner_id=? AND closed_at IS NULL',now,id,user))===1});
  }
  if(action==='posts'){
   const body=text(b.body,2000);if(!body)return reply(400,{error:'Escreve uma mensagem até 2000 caracteres.'});
   if(!await reserve('post',50))return reply(429,{error:'Limite diário de mensagens atingido.'});
   const r=await run(`INSERT INTO private_group_posts(group_id,author_id,body,created_at) SELECT g.id,?,?,? FROM private_groups g WHERE g.id=? AND g.closed_at IS NULL AND (SELECT COUNT(*) FROM private_group_posts WHERE group_id=g.id)<1000 AND EXISTS(SELECT 1 FROM private_group_participants WHERE group_id=g.id AND account_id=? AND status='active')`,user,body,now,id,user);
   return changes(r)===1?reply(201,{success:true}):reply(409,{error:'Não foi possível enviar. O grupo pode estar encerrado ou cheio.'});
  }
  if(action==='report'){
   const reason=text(b.reason,300);
   if(!reason||!Number.isSafeInteger(b.seq)||b.seq<1)return reply(400,{error:'Indica a mensagem e o motivo.'});
   if(!await reserve('report',8))return reply(429,{error:'Limite diário de denúncias atingido.'});
   const r=await run(`INSERT INTO private_group_reports(post_seq,reporter_id,reason,created_at) SELECT po.seq,?,?,? FROM private_group_posts po JOIN private_group_participants pt ON pt.group_id=po.group_id AND pt.account_id=? JOIN private_groups grp ON grp.id=po.group_id
    WHERE po.seq=? AND po.group_id=? AND po.author_id<>? AND pt.status='active' AND po.seq>pt.start_seq AND grp.closed_at IS NULL
    AND NOT EXISTS(SELECT 1 FROM inbox_blocks WHERE (account_id=? AND blocked_id=po.author_id) OR (account_id=po.author_id AND blocked_id=?)) ON CONFLICT DO NOTHING`,user,reason,now,user,b.seq,id,user,user,user);
   return changes(r)===1?reply(201,{success:true}):reply(404,{error:'Mensagem não disponível para denúncia.'});
  }
  return reply(404,{error:'Pedido desconhecido.'});
 }catch{return reply(503,{error:'Os grupos estão temporariamente indisponíveis.'});}
}
