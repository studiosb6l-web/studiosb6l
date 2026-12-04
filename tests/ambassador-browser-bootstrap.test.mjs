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
  assert.equal(getElementById('invites').textContent,'Ainda não há convites.');
  assert.equal(listCalls,1);
 }else{
  assert.match(getElementById('status').textContent,/incompleta ou é inválida/);
  assert.equal(listCalls,0);
 }
});
