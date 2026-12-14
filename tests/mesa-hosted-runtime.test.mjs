import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';

test('Cloudflare Worker runtime and isolated D1 process and replay a real short WAV', {skip:!process.env.MESA_WORKER_RUNTIME,timeout:30000}, async()=>{
 const {Miniflare}=await import('miniflare');
 const key=randomBytes(32).toString('hex'), account=randomUUID(), op=randomUUID();
 const source=n=>readFileSync('cloudflare/stems/'+n,'utf8');
 const mf=new Miniflare({enableDevRegistry:false,telemetry:{enabled:false},workers:[{config:{name:'mesa-runtime-proof',compatibilityDate:'2026-11-19',
  manifest:{mainModule:'hosted-pilot-worker.mjs',modules:{
   'hosted-pilot-worker.mjs':{type:'esm',contents:source('hosted-pilot-worker.mjs')},
   'hosted-pilot-contract.mjs':{type:'esm',contents:source('hosted-pilot-contract.mjs')}}},
  env:{MESA_QA_PROCESSOR_ENABLED:{type:'text',value:'true'},STEMS_TRIAL_ENGINE_KEY:{type:'text',value:key},
   QA_DB:{type:'d1',id:'6fbc6036-7aa4-402c-a819-3c92dcc59082'}}},dev:{rootPath:process.cwd()}}]});
 try{
  const db=await mf.getD1Database('QA_DB');
  for(const sql of readFileSync('cloudflare/stems/hosted-pilot.sql','utf8').replace(/^--.*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean))
    await db.prepare(sql).run();
  const wav=Buffer.alloc(32044);
  wav.write('RIFF',0);wav.writeUInt32LE(32036,4);wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(16000,24);wav.writeUInt32LE(32000,28);wav.writeUInt16LE(2,32);
  wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(32000,40);
  for(let i=0;i<16000;i++)wav.writeInt16LE(Math.round(4000*Math.sin(2*Math.PI*320*i/16000)),44+i*2);
  const headers={'X-B6L-Trial-Key':key,'X-B6L-Account':account,'X-B6L-Trial-Operation':op,'Content-Type':'audio/wav'};
  const root='https://stems-trial.internal/v1/trial/';
  const r=await mf.dispatchFetch(root+'process',{method:'POST',headers,body:wav});
  assert.equal(r.status,200,await r.clone().text());
  const receipt=await r.json();assert.equal(receipt.duration_seconds,1);
  const preview=root+'preview/'+receipt.preview_handle;
  assert.equal((await mf.dispatchFetch(preview,{headers:{...headers,'X-B6L-Account':randomUUID()}})).status,404);
  const a=await mf.dispatchFetch(preview,{headers}), b=await mf.dispatchFetch(preview,{headers});
  assert.equal(a.status,200);assert.equal(b.status,200);
  const processed=Buffer.from(await a.arrayBuffer());
  assert.deepEqual(processed,Buffer.from(await b.arrayBuffer()));assert.notDeepEqual(processed,wav);
  assert.equal((await mf.dispatchFetch(root+'export/'+receipt.preview_handle,{headers})).status,404);
 }finally{await mf.dispose();}
});
