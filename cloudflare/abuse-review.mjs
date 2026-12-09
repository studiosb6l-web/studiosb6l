import {trustedAuthOrigin} from './auth-origins.mjs';
import {authorize} from './authorization-policy.mjs';
import {resolveSession} from './session-guard.mjs';

export const ABUSE_REVIEW_PATH='/administracao/revisao-de-casos/';
const classifications={refund_request:'Pedido de reembolso',confirmed_refund:'Reembolso confirmado',dispute:'Contestação de pagamento',suspected_abuse:'Suspeita de abuso'};
const decisions={pending:'Por analisar',no_action:'Sem ação',monitor:'Acompanhar',escalate:'Encaminhar para análise manual'};
const referencePattern=/^(?:(?:pi|re|dp|ch)_[A-Za-z0-9]{6,80}|case-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"};
const response=(message,status)=>new Response(message,{status,headers:{...headers,'Content-Type':'text/plain; charset=utf-8'}});
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const options=values=>Object.entries(values).map(([id,label])=>`<option value="${id}">${label}</option>`).join('');
const render=rows=>new Response(`<!doctype html><html lang="pt"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Revisão de casos | STUDIOSB6L</title><style>body{background:#101827;color:#eee;font:16px system-ui;margin:24px}main{max-width:900px;margin:auto}h1,a{color:#e1bf78}label{display:block;margin:12px 0}input,select,button{box-sizing:border-box;font:inherit;max-width:100%;padding:8px}article{border-top:1px solid #75623b;margin-top:12px;padding:12px 0;overflow-wrap:anywhere}</style><main><a href="/administracao/">Voltar à administração</a><h1>Revisão de casos</h1><p>Registo interno. Não suspende contas nem processa reembolsos. Não introduzas dados pessoais, IP, telefone ou dados de cartão.</p><form method="post"><label>Referência de pagamento ou do caso <input name="reference" maxlength="85" required></label><p>Usa uma referência Stripe (pi_, re_, dp_, ch_) ou uma referência interna no formato case-UUID.</p><label>Classificação <select name="classification">${options(classifications)}</select></label><label>Decisão de revisão <select name="decision">${options(decisions)}</select></label><button>Registar revisão</button></form><h2>Últimos 50 registos</h2>${rows.length?rows.map(row=>`<article><strong>${escape(row.reference)}</strong><br>${escape(classifications[row.classification])} · ${escape(decisions[row.decision])}<br><time>${escape(new Date(row.reviewed_at).toISOString())}</time></article>`).join(''):'<p>Sem registos.</p>'}</main></html>`,{headers});

export async function abuseReview(request,env){
  if(env.ABUSE_REVIEW_ENABLED!=='true')return response('Não encontrado.',404);
  if(!['GET','POST'].includes(request.method))return response('Método não permitido.',405);
  const origin=request.headers.get('Origin');
  if((request.method==='POST'||origin)&&!trustedAuthOrigin(origin))return response('Acesso negado.',403);
  const session=await resolveSession(request,env);
  if(!authorize(session,'admin:read'))return response('Acesso de administrador necessário.',403);
  try{
    const active=await env.DB.prepare("SELECT id FROM accounts WHERE id=? AND role='owner' AND verified=1 AND disabled=0").bind(session.userId).first();
    if(!active)return response('Acesso de administrador necessário.',403);
  }catch{return response('Registo temporariamente indisponível.',503);}

  if(request.method==='GET'){
    try{
      const data=await env.DB.prepare('SELECT reference,classification,decision,reviewed_at FROM abuse_review_cases ORDER BY reviewed_at DESC,id DESC LIMIT 50').all();
      return render(data.results||[]);
    }catch{return response('Registo temporariamente indisponível.',503);}
  }
  if(env.STOP_SERVICE==='true')return response('Registo temporariamente indisponível.',503);
  if((request.headers.get('Content-Type')||'').split(';')[0]!=='application/x-www-form-urlencoded')return response('Formulário inválido.',415);
  if(!request.body)return response('Formulário inválido.',400);
  const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
  let text='',size=0;
  try{
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>768){await reader.cancel();return response('Formulário demasiado grande.',413);}
      text+=decoder.decode(value,{stream:true});
    }
    text+=decoder.decode();
  }catch{return response('Formulário inválido.',400);}
  const form=new URLSearchParams(text);
  if([...form].length!==3||!['reference','classification','decision'].every(key=>form.getAll(key).length===1))return response('Formulário inválido.',400);
  const reference=form.get('reference'),classification=form.get('classification'),decision=form.get('decision');
  if(!referencePattern.test(reference)||!Object.hasOwn(classifications,classification)||!Object.hasOwn(decisions,decision))return response('Revê a referência, a classificação e a decisão.',400);
  try{
    await env.DB.prepare('INSERT INTO abuse_review_cases(id,reference,classification,decision,reviewed_at) VALUES(?,?,?,?,?) ON CONFLICT(reference,classification,decision) DO NOTHING').bind(crypto.randomUUID(),reference,classification,decision,Date.now()).run();
    return new Response(null,{status:303,headers:{...headers,Location:ABUSE_REVIEW_PATH}});
  }catch{return response('Registo temporariamente indisponível.',503);}
}
