import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {collectOwnerAction,ownerActionSummary,readOwnerActionCounts} from '../cloudflare/owner-action-counts.mjs';

const origin='https://www.studiosb6l.com';
const url='https://studiosb6l-artists-api.studiosb6l.workers.dev/api/site-action-count';
function fixture(){
  const db=new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../cloudflare/migrations/032_owner_action_counts.sql',import.meta.url),'utf8'));
  return {db,env:{OWNER_COUNTER_ENABLED:'true',DB:{prepare:q=>({bind:(...args)=>({
    run:async()=>db.prepare(q).run(...args),first:async()=>db.prepare(q).get(...args)
  })})}}};
}
const post=(body,from=origin,target=url)=>new Request(target,{method:'POST',body,headers:{Origin:from}});
test('isolated D1 schema counts each action without storing identity or content',async()=>{
 const {env,db}=fixture();
 for(const kind of ['p','p','p','s','s'])assert.equal((await collectOwnerAction(post(kind),env)).status,204);
 assert.deepEqual(await readOwnerActionCounts(env),[3,0,2,3,0,2]);
 assert.deepEqual(db.prepare('PRAGMA table_info(owner_action_counts)').all().map(row=>row.name),['day','pages','windows','searches']);
});
test('rejects unknown origin, full search terms, query strings and disabled writing',async()=>{
 const {env}=fixture();
 for(const [req,status] of [[post('p','https://other.invalid'),403],[post('private query'),400],[post('p',origin,url+'?search=private'),400],[post('constructor'),400],[post('w'),400],[new Request(url,{headers:{Origin:origin}}),405]]){
  assert.equal((await collectOwnerAction(req,env)).status,status);
 }
 assert.equal((await collectOwnerAction(post('p'),{...env,OWNER_COUNTER_ENABLED:'false'})).status,503);
 assert.deepEqual(await readOwnerActionCounts(env),[0,0,0,0,0,0]);
});
test('caps daily D1 writes and keeps a separate manual starting balance',async()=>{
 const {env,db}=fixture();
 await collectOwnerAction(post('p'),env);
 db.exec('UPDATE owner_action_counts SET pages=5000');
 assert.equal((await collectOwnerAction(post('s'),env)).status,204);
 assert.deepEqual(await readOwnerActionCounts(env),[5000,0,0,5000,0,0]);
 const html=ownerActionSummary([3,1,2,3,1,2]);
 assert.match(html,/Total desde a ativação: <strong>5/);
 assert.match(ownerActionSummary([0,0,0,0,0,0]),/Total desde a ativação: <strong>0/);
 assert.match(ownerActionSummary(null),/Contagem ainda indisponível/);
});
test('page and search send fixed codes only after consent; opening is ignored',()=>{
 const script=readFileSync(new URL('../assets/owner-action-beacon.js',import.meta.url),'utf8');
 const listeners={}, windows={}, sent=[];
 let consent='no';
 const win={addEventListener:(name,fn)=>{windows[name]=fn;}};
 const doc={readyState:'complete',addEventListener:(name,fn)=>{listeners[name]=fn;}};
 const run=()=>vm.runInNewContext(script,{window:win,document:doc,localStorage:{getItem:()=>consent},
   fetch:async(endpoint,options)=>{sent.push({endpoint,...options});}});
 const marked={matches:()=>true};
 run();listeners.submit({target:marked});assert.equal(sent.length,0);
 consent='yes';listeners['b6l:statistics-accepted']();listeners['b6l:statistics-accepted']();run();
 listeners.toggle?.({newState:'closed',target:marked});
 listeners.toggle?.({newState:'open',target:marked});
 listeners.submit({target:marked,query:'not collected'});
 assert.deepEqual(sent.map(s=>s.body),['p','s']);
 assert.ok(sent.every(s=>s.credentials==='omit'&&s.referrerPolicy==='no-referrer'));
 consent='no';listeners.submit({target:marked});assert.equal(sent.length,2);
});

test('public counter starts at the approved reference and adds only new activity',async()=>{
 const {env}=fixture();
 const req=new Request(url.replace('action-count','action-total'),{headers:{Origin:origin}});
 const {readPublicActionTotal}=await import('../cloudflare/owner-action-counts.mjs');
 const active={...env,OWNER_COUNTER_PUBLIC:'true',OWNER_COUNTER_MANUAL_BALANCE:'11297355'};
 assert.equal((await readPublicActionTotal(req,env)).status,404);
 assert.equal((await collectOwnerAction(post('p'),{...env,OWNER_COUNTER_ENABLED:'false'})).status,503);
 assert.deepEqual(await (await readPublicActionTotal(req,active)).json(),{total:11297355});
 await collectOwnerAction(post('p'),env);
 await collectOwnerAction(post('s'),env);
 assert.deepEqual(await (await readPublicActionTotal(req,active)).json(),{total:11297357});
 assert.equal((await readPublicActionTotal(req,{...active,STOP_SERVICE:'true'})).status,404);
});
