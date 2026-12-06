import test from 'node:test';
import assert from 'node:assert/strict';
import {recordingBundle,sourceLevels} from '../cloudflare/private-media-pilot/public/label-followup.mjs';
import {creditText,recordingCredits} from '../cloudflare/private-media-pilot/public/label-credits.mjs';
test('voice, instrument and final mix follow the explicitly selected physical inputs',()=>{
 assert.deepEqual(sourceLevels('mix',[.4],.2),{voice:null,instrument:null,mix:.2});
 assert.deepEqual(sourceLevels('instrument',[.4],.2),{voice:null,instrument:.4,mix:.2});
 assert.deepEqual(sourceLevels('voice',[.4],.2),{voice:.4,instrument:null,mix:.2});
 assert.deepEqual(sourceLevels('split',[.4,.1],.2),{voice:.4,instrument:.1,mix:.2});
 assert.deepEqual(sourceLevels('split',[.4],.2),{voice:null,instrument:null,mix:.2});
});
test('ZIP has UTF-8 filenames, CRC32 and entries for both outputs',async()=>{
 const b=await recordingBundle([{name:'a.wav',data:new Blob(['123456789'])},{name:'b.webm',data:new Blob(['video'])}],new Date('2026-12-06T12:05:04.000Z'));
 const v=new DataView(await b.arrayBuffer());
 assert.equal(v.getUint32(0,true),0x04034b50);
 assert.equal(v.getUint32(14,true),0xcbf43926);
 assert.equal(v.getUint32(v.byteLength-22,true),0x06054b50);
 assert.equal(v.getUint16(v.byteLength-12,true),2);
});
test('recorded timestamp is preserved automatically in the credits',()=>{
 const recordedAt='2026-12-06T12:05:04.123Z';
 assert.match(creditText(recordingCredits({recordedAt})),/2026-12-06T12:05:04\.123Z/);
 assert.equal(recordingCredits({recordedAt:'not a timestamp'}).recordedAt,'');
});
