import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

const file = new URL('../stems/client/delivery.js', import.meta.url);
const delivery = readFileSync(file, 'utf8');
const start = delivery.indexOf('function softwareWav(');
const end = delivery.indexOf('const wavLayout=', start);
const softwareWav = runInNewContext(delivery.slice(start, end) + '\nsoftwareWav',
  { TextEncoder, DataView, Uint8Array, Blob });

test('staged WAV renderer independently preserves existing source comment and software', async () => {
  const original = {
    ICMT: 'Synthetic test origin comment',
    ISFT: 'Synthetic source renderer',
  };
  const output = await softwareWav(new ArrayBuffer(44), [new Uint8Array(12)], 12,
    { ...original, exportNote: 'Test edit', includeWavSourceComment: false }, false, true).arrayBuffer();
  const text = new TextDecoder().decode(output);
  assert.match(text, /Synthetic test origin comment/);
  assert.match(text, /Software da fonte: Synthetic source renderer/);
  assert.match(text, /Test edit/);
  assert.deepEqual(original, { ICMT: 'Synthetic test origin comment', ISFT: 'Synthetic source renderer' });
});

test('staged export has no source comment omission switch or editable source comment', () => {
  assert.doesNotMatch(delivery, /metadata-include-wav-source|includeWavSourceComment/);
  const fields = delivery.match(/const editableFields=(.*?);/)[1];
  assert.doesNotMatch(fields, /ICMT|ISFT/);
});
