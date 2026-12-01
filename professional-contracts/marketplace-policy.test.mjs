import test from 'node:test';
import assert from 'node:assert/strict';
import {canEditService,canRequestService,canSubmitQuote,canAcceptQuote} from './marketplace-policy.js';
const p={id:'p',verified:true}, c={id:'c'}, s={id:'s',professional_id:'p',status:'published'}, r={id:'r',service_id:'s',client_id:'c',status:'open'}, q={request_id:'r',professional_id:'p',status:'submitted',gross_cents:1000,expires_at:'2030-01-01T00:00:00Z'};
test('only verified owner edits',()=>{assert.equal(canEditService(p,s),true);assert.equal(canEditService(c,s),false)});
test('no self request',()=>{assert.equal(canRequestService(p,s),false);assert.equal(canRequestService(c,s),true)});
test('only service owner submits',()=>{assert.equal(canSubmitQuote(p,s,r),true);assert.equal(canSubmitQuote(c,s,r),false)});
test('only client accepts valid unexpired quote',()=>{assert.equal(canAcceptQuote(c,s,r,q,0),true);assert.equal(canAcceptQuote(p,s,r,q,0),false);assert.equal(canAcceptQuote(c,s,r,q,Date.parse(q.expires_at)),false);assert.equal(canAcceptQuote(c,s,r,{...q,professional_id:'other'},0),false)});
