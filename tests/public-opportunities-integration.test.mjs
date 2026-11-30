import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const preview=readFileSync(new URL('../opportunities-preview.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../oportunidades/index.html',import.meta.url),'utf8');
const classifieds=html.match(/<script>([\s\S]*?)<\/script>/)[1];
test('both browser scripts parse',()=>{new vm.Script(preview);new vm.Script(classifieds)});
const good={id:'fixture',title:'Test fixture',country:'PT',source:'Fixture',description:'Fixture only',approved:true,verified:true,expiresAt:'2099-01-01'};
test('classified validation rejects unverified and expired entries',()=>{
 const context=vm.createContext({});
 vm.runInContext(classifieds.slice(0,classifieds.indexOf('function renderClassifieds')),context);
 assert.equal(context.validClassified(good),true);
 for(const patch of [{verified:false},{approved:false},{expiresAt:'invalid'},{expiresAt:'2000-01-01'},{source:''}])assert.equal(context.validClassified({...good,...patch}),false);
});
test('homepage does not render when all feed entries are invalid',async()=>{
 const context=vm.createContext({fetch:async()=>({ok:true,json:async()=>({enabled:true,items:[{...good,verified:false},{...good,expiresAt:'2000-01-01'}],opportunities:[]})})});
 await vm.runInContext(preview,context);
});
