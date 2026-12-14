import test from 'node:test';
import assert from 'node:assert/strict';
import {mesaCampaignLink,readMesaCampaign,mesaLaunchMeasurement} from '../assets/mesa-launch-attribution.mjs';

test('approved share links retain one canonical landing target and five clear sources',()=>{
 for(const source of ['whatsapp','youtube','tiktok','facebook','instagram']){
  const u=new URL(mesaCampaignLink(source));assert.equal(u.origin+u.pathname,'https://www.studiosb6l.com/mesa-de-stems/');
  assert.equal(readMesaCampaign(u.search).campaign_source,source);
 }
 assert.equal(mesaCampaignLink('person@example.com'),null);
});
test('allowlisted attribution never records consent-less, duplicated or arbitrary input',()=>{
 const u=new URL(mesaCampaignLink('youtube')), campaign=readMesaCampaign(u.search);
 assert.equal(readMesaCampaign(u.search+'&utm_source=whatsapp'),null);
 assert.equal(readMesaCampaign(u.search.replace('utm_medium=video','utm_medium=other')),null);
 const args={name:'mesa_landing_view',campaign:{...campaign,email:'person@example.com',file:'track.wav'}};
 assert.equal(mesaLaunchMeasurement({...args,consented:false}),null);
 assert.deepEqual(mesaLaunchMeasurement({...args,consented:true}),{event:'mesa_landing_view',tool:'mesa',...campaign});
});
test('conversion requires confirmed processing, never a click, failure or replay',()=>{
 const campaign=readMesaCampaign(new URL(mesaCampaignLink('whatsapp')).search);
 const input={name:'mesa_trial_completed',campaign,consented:true};
 for(const state of ['click','failed','replay',undefined])assert.equal(mesaLaunchMeasurement({...input,startedOrDone:state}),null);
 assert.equal(mesaLaunchMeasurement({...input,startedOrDone:'confirmed_success'}).event,'mesa_trial_completed');
});
