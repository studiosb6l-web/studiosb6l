import test from 'node:test';
import assert from 'node:assert/strict';
import {recordingCredits,creditText,embedWavCredits,normaliseIsrc} from '../cloudflare/private-media-pilot/public/label-credits.mjs';

test('all fields optional; roles, people and instruments are independently optional',()=>{
 assert.equal(creditText(recordingCredits()),'Gravado em: STUDIOS B6L');
 const c=recordingCredits({artist:'  Íris e João  ',entries:[
  {role:'choir',name:'Ana & Inês'},{instrument:'Violoncelo'},{name:'Luís'},
  {role:'composer'},{role:'__proto__',name:'X'}
 ]});
 assert.equal(creditText(c),[
  'Gravado em: STUDIOS B6L','Artista / banda: Íris e João','Coro / vozes de apoio: Ana & Inês','Violoncelo','Luís','X'
 ].join('\n'));
});
test('RIFF metadata preserves the complete original PCM bytes and correct even padding',async()=>{
 const pcm=Buffer.from('524946462800000057415645666d7420100000000100010080bb00000077010002001000646174610400000001ff0201','hex');
 const metadata=recordingCredits({title:'Noite',artist:'Íris',entries:[{role:'choir',name:'João'}]});
 const wav=Buffer.from(await (await embedWavCredits(new Blob([pcm]),metadata)).arrayBuffer());
 assert.equal(wav.readUInt32LE(4),wav.length-8);
 assert.deepEqual(wav.subarray(8,pcm.length),pcm.subarray(8));
 assert.equal(wav.subarray(pcm.length,pcm.length+4).toString(),'LIST');
 assert.equal(wav.readUInt32LE(pcm.length+4),wav.length-pcm.length-8);
 assert.equal(wav.subarray(pcm.length+8,pcm.length+12).toString(),'INFO');
 assert.equal(wav.length%2,0);
 assert.match(wav.toString('utf8'),/Gravado em: STUDIOS B6L\nTítulo: Noite\nArtista \/ banda: Íris\nCoro \/ vozes de apoio: João/);
 await assert.rejects(embedWavCredits(new Blob(['bad']),metadata),/não tem o formato/);
});

test('an existing ISRC is optional, validated locally and stored as an aXML identifier',async()=>{
 assert.equal(normaliseIsrc('ISRC pt-ab1-26-12345'),'PTAB12612345');
 assert.equal(normaliseIsrc('no code'),'');
 const wav=Buffer.from('524946462800000057415645666d7420100000000100010080bb00000077010002001000646174610400000001ff0201','hex');
 const blob=await embedWavCredits(new Blob([wav]),recordingCredits({isrc:'pt-ab1-26-12345'}));
 const bytes=Buffer.from(await blob.arrayBuffer());
 assert.equal(bytes.readUInt32LE(4),bytes.length-8);
 assert.deepEqual(bytes.subarray(8,wav.length),wav.subarray(8));
 assert.match(bytes.toString('utf8'),/axml[\s\S]*<dc:identifier>ISRC:PTAB12612345<\/dc:identifier>/);
});
