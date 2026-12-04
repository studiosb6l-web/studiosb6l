import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {ambassadorPortal} from '../cloudflare/ambassador-portal.mjs';

async function renderWithWorkerNameHelper(admin) {
 const native=Function.prototype.toString;
 Function.prototype.toString=function(){
  const source=native.call(this);
  // Preserve the deployed bundler behavior in this regression without adding a test dependency.
  if(!['adminClient','recipientClient'].includes(this.name))return source;
  return source.replace('id=>document.getElementById(id)','__name(id=>document.getElementById(id),"$")');
 };
 try{return await ambassadorPortal({admin})}finally{Function.prototype.toString=native}
}
function fakeElement(){
 return {children:[],textContent:'',disabled:true,hidden:true,
  append(...children){this.children.push(...children)},
  replaceChildren(){this.children=[]},
  addEventListener(name,fn){this[name]=fn},
 };
}
for (const admin of [true,false]) test(`AMBASSADOR browser bootstrap works after bundling (${admin?'admin':'recipient'})`,async()=>{
 const response=await renderWithWorkerNameHelper(admin);
 const html=await response.text();
 // This is the generated, exact inline script, not an HTML sanitizer.
 const [,inline]=html.split('<script>');
 assert(inline);
 const [script]=inline.split('</script>');
 assert.match(script,/__name\(id=>/);
 const hash=createHash('sha256').update(script).digest('base64');
 assert(response.headers.get('Content-Security-Policy').includes(`'sha256-${hash}'`));
 const elements=new Map();
 const getElementById=id=>{if(!elements.has(id))elements.set(id,fakeElement());return elements.get(id)};
 let listCalls=0;
 runInNewContext(script,{
  document:{getElementById,createElement:fakeElement,createTextNode:text=>({textContent:text})},
  location:{hash:'',pathname:'/ambassador/'},history:{replaceState(){}},
  fetch:async(path,options)=>{listCalls++;assert.equal(path,'/api/ambassador/admin/invites');assert.equal(options.method,'GET');return {ok:true,json:async()=>({success:true,items:[]})}}
 });
 await new Promise(resolve=>setImmediate(resolve));
 if(admin){
  assert(getElementById('sectors').children.length>0);
  assert.equal(getElementById('generate').disabled,false);
  assert.equal(getElementById('invites').textContent,'Ainda não há convites ativos.');
  assert.equal(listCalls,1);
 }else{
  assert.match(getElementById('status').textContent,/incompleta ou é inválida/);
  assert.equal(listCalls,0);
 }
});

test('founder must confirm each action and can review cancelled invitations',async()=>{
 const html=await (await ambassadorPortal({admin:true})).text(),script=html.split('<script>')[1].split('</script>')[0];
 const elements=new Map(),getElementById=id=>{if(!elements.has(id))elements.set(id,fakeElement());return elements.get(id)};
 const requests=[],questions=[];
 const pending={id:'pending',email:'pending@example.invalid',redeemedAt:null,revokedAt:null,expiresAt:Date.now()+60000,sectors:['teacher']};
 const used={...pending,id:'used',email:'used@example.invalid',redeemedAt:Date.now()};
 let confirm=false;
 runInNewContext(script,{
  document:{getElementById,createElement:fakeElement,createTextNode:text=>({textContent:text})},
  window:{confirm(question){questions.push(question);return confirm}},
  fetch:async(path,options)=>{
   requests.push([path,options.body]);
   if(path.endsWith('/revoke')){
    const item=[pending,used].find(row=>row.id===JSON.parse(options.body).id);
    item.revokedAt=Date.now();
    return {ok:true,json:async()=>({success:true,revoked:true})};
   }
   const history=path.includes('history=1');
   return {ok:true,json:async()=>({success:true,items:[pending,used].filter(row=>(row.revokedAt!==null)===history),hasNext:false})};
  }
 });
 await new Promise(resolve=>setImmediate(resolve));
 const cards=()=>getElementById('invites').children;
 assert.equal(cards()[0].children[2].textContent,'Cancelar convite');
 assert.equal(cards()[1].children[2].textContent,'Retirar estatuto de embaixador');
 await cards()[0].children[2].click();
 assert.equal(requests.length,1);
 assert.match(questions[0],/pending@example\.invalid/);
 confirm=true;
 await cards()[0].children[2].click();
 assert.equal(JSON.parse(requests[1][1]).id,'pending');
 assert.equal(cards().length,1);
 await cards()[0].children[2].click();
 assert.equal(JSON.parse(requests[3][1]).id,'used');
 assert.match(questions.at(-1),/Esta ação não apaga a conta/);
 assert.equal(getElementById('status').textContent,'Estatuto de embaixador retirado.');
 getElementById('show-history').checked=true;
 await getElementById('show-history').change();
 assert.match(requests.at(-1)[0],/history=1/);
 assert.deepEqual(cards().map(card=>card.children.length),[2,2]);
 assert.match(cards()[0].children[1].textContent,/Convite cancelado/);
 assert.match(cards()[1].children[1].textContent,/Estatuto retirado/);
});
