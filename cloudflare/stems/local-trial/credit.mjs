const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const reply = (status,data) => Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const eligible = "a.id=? AND a.role='visitor' AND a.verified=1 AND a.disabled=0";
const lookup = (db,id) => db.prepare(
 "SELECT c.request_id FROM accounts a LEFT JOIN stems_local_trial_consumptions c ON c.account_id=a.id WHERE "+eligible
).bind(id).first();

// Tests inject the existing application session resolver; production must use
// its real cookie/session and rate checks, not a browser-supplied account ID.
export async function localTrialCredit(request,env,{resolveSession,checkLimit,accountOrigin}) {
 if (!env.DB || env.STEMS_LOCAL_TRIAL_ENABLED !== 'true' || env.STOP_SERVICE==='true') return reply(503,{available:false});
 const url=new URL(request.url),origin=request.headers.get('Origin');
 if(url.origin!==accountOrigin||url.search||request.headers.has('Authorization')||(origin&&origin!==accountOrigin))return reply(403,{available:false});
 const status=url.pathname==='/api/stems/local-trial/status',consume=url.pathname==='/api/stems/local-trial/consume';
 if(!status&&!consume)return reply(404,{available:false});
 if(request.method!==(status?'GET':'POST'))return reply(405,{available:false});
 let operation;
 if(consume){
  if(origin!==accountOrigin||request.body!==null||request.headers.has('Content-Type')||
     ![null,'0'].includes(request.headers.get('Content-Length')))return reply(400,{available:false});
  operation=request.headers.get('X-B6L-Trial-Request');
  if(!UUID.test(operation??''))return reply(400,{available:false});
 }
 const session=await resolveSession(request,env);
 if(!session||session.role!=='visitor'||!session.userId)return reply(401,{available:false});
 if(!await checkLimit(request,env))return reply(429,{available:false});
 const db=env.DB;
 try {
  if(status){
   const row=await lookup(db,session.userId);
   if(!row)return reply(403,{available:false});
   return reply(200,{available:row.request_id===null});
  }
  const r=await db.prepare(
   "INSERT INTO stems_local_trial_consumptions(account_id,consumed_at,request_id) SELECT a.id,?,? FROM accounts a WHERE "+eligible+
   " ON CONFLICT(account_id) DO NOTHING"
  ).bind(Date.now(),operation,session.userId).run();
  if(Number(r.meta?.changes)===1)return reply(200,{consumed:true});
  const row=await lookup(db,session.userId);
  if(!row)return reply(403,{available:false});
  if(row.request_id===operation)return reply(200,{consumed:true});
  return reply(409,{available:false});
 }catch {return reply(503,{available:false});}
}
