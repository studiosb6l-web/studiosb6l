import test from 'node:test';
import assert from 'node:assert/strict';
import {validateService,validateRequest,validateQuote} from './marketplace-validation.js';
const service={title:'Piano recording',description:'Studio piano recording',category:'Music performance',currency:'EUR',price_from_cents:5000};
test('valid service',()=>assert.equal(validateService(service),true));
test('invalid price and category',()=>{assert.equal(validateService({...service,price_from_cents:-1}),false);assert.equal(validateService({...service,category:'invalid'}),false)});
test('request requires brief',()=>assert.equal(validateRequest({service_id:'s',brief:''}),false));
test('quote requires future expiry',()=>{const q={request_id:'r',deliverables:'Studio recording',gross_cents:1000,expires_at:'2030-01-01T00:00:00Z'};assert.equal(validateQuote(q,0),true);assert.equal(validateQuote(q,Date.parse(q.expires_at)),false)});
