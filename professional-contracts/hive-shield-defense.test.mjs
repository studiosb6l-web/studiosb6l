import test from 'node:test';
import assert from 'node:assert/strict';
import {assessRequest} from './hive-shield-defense.js';
test('rate limit',()=>assert.equal(assessRequest({requestsInWindow:11,limit:10}).status,429));
test('confirmed compromise',()=>assert.equal(assessRequest({compromisedSession:true}).action,'revoke_session'));
test('confirmed attack',()=>assert.equal(assessRequest({verifiedAttack:true}).action,'deny_request'));
test('decoy alone requires review',()=>assert.equal(assessRequest({requestsInWindow:1,limit:10,decoyTriggered:true}).action,'review'));
test('normal request allowed',()=>assert.equal(assessRequest({requestsInWindow:1,limit:10}).action,'allow'));
test('unknown telemetry reviewed',()=>assert.equal(assessRequest({}).action,'review'));
