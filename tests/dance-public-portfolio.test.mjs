import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const source=fs.readFileSync('assets/professional-public.js','utf8');
async function render(patch={}){
 const nodes=new Map(),frames=[];
 const element=tag=>({tag,children:[],hidden:false,textContent:'',style:{cssText:''},append(...children){this.children.push(...children);},replaceChildren(...children){this.children=children;}});
 for(const id of ['status','name','sector','location','bio','details','offers','needs','photo','profile'])nodes.set(id,element('div'));
 const profile={id:'11111111-1111-4111-8111-111111111111',kind:'dancer',name:'Dancer',sector:'Dance',country:'Portugal',city:'Lisbon',bio:'Portfolio',services:[],seeking:[],details:{},publishConsent:true,videoRights:true,videos:['abcdefghijk'],...patch};
 const document={getElementById:id=>nodes.get(id),createElement(tag){const node=element(tag);if(tag==='iframe')frames.push(node);return node;}};
 const context={document,URL,URLSearchParams,location:{search:'?id='+profile.id},fetch:async()=>Response.json({profile})};
 await vm.runInNewContext(source,context);return {nodes,frames};
}
test('public portfolio makes no YouTube connection until a visitor chooses playback',async()=>{
 const {nodes,frames}=await render();assert.equal(frames.length,0);const section=nodes.get('profile').children.at(-1),box=section.children.at(-1),button=box.children[0];assert.match(button.textContent,/Reproduzir/);button.onclick();assert.equal(frames.length,1);assert.equal(frames[0].src,'https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0');
 assert.equal(frames[0].referrerPolicy,'no-referrer');
});
test('foreign URLs, absent rights, excessive lists never create a player',async()=>{
 for(const patch of [{videos:['https://evil.test/abcdefghijk']},{videoRights:false},{videos:Array(4).fill('abcdefghijk')}]){
  const {nodes,frames}=await render(patch);assert.equal(nodes.get('profile').children.length,0);assert.equal(frames.length,0);
 }
});

test('music, band, audio and education profiles receive the same three-video portfolio',async()=>{
 for(const kind of ['musician','band','audio_engineer','mastering','teacher','student','school','conservatory','actor','director','company']){
  const {nodes,frames}=await render({kind,videos:['abcdefghijk','lmnopqrstuv','wxyz0123456']});
  const section=nodes.get('profile').children.at(-1);assert.equal(section.children.length,5,kind);assert.equal(frames.length,0);
 }
});
