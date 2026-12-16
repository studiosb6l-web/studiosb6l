// Device-only, listen-only QA. No fetch, download, persistent media or server processing.
export const MAX_BYTES = 50_000_000;
export const MAX_SECONDS = 300;
const PREVIEW_RATE = 24000;

function durationOf(file) {
 return new Promise((resolve, reject) => {
  const media = document.createElement('audio');
  media.preload = 'metadata';
  const url = URL.createObjectURL(file);
  const timer = setTimeout(() => finish('decode_timeout'), 10000);
  function finish(error) {
   const duration = media.duration;
   clearTimeout(timer);
   media.onloadedmetadata = media.onerror = null;
   media.removeAttribute('src');
   media.load();
   URL.revokeObjectURL(url);
   if (error || !Number.isFinite(duration) || duration <= 0) reject(new Error(error || 'invalid_duration'));
   else resolve(duration);
  }
  media.onloadedmetadata = () => finish();
  media.onerror = () => finish('unsupported_audio');
  media.src = url;
 });
}

export async function makePreview(file) {
 if (!(file instanceof Blob) || file.size === 0) throw new Error('invalid_file');
 if (file.size > MAX_BYTES) throw new Error('file_too_large');
 if (await durationOf(file) > MAX_SECONDS) throw new Error('too_long');
 const Offline = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
 if (!Offline) throw new Error('unsupported_browser');
 const decoder = new Offline(1,1,PREVIEW_RATE);
 const sourceBuffer = await decoder.decodeAudioData(await file.arrayBuffer());
 if (sourceBuffer.length > MAX_SECONDS * PREVIEW_RATE) throw new Error('too_long');
 const ctx = new Offline(1,sourceBuffer.length,PREVIEW_RATE);
 const source = ctx.createBufferSource();
 const filter = ctx.createBiquadFilter();
 filter.type = 'highpass';
 filter.frequency.value = 35;
 const compressor = ctx.createDynamicsCompressor();
 compressor.threshold.value = -16;
 compressor.knee.value = 12;
 compressor.ratio.value = 2.5;
 compressor.attack.value = 0.006;
 compressor.release.value = 0.15;
 const ceiling = ctx.createGain();
 ceiling.gain.value = 0.88;
 source.buffer = sourceBuffer;
 source.connect(filter).connect(compressor).connect(ceiling).connect(ctx.destination);
 source.start();
 // The caller retains only the rendered buffer for this page session.
 return ctx.startRendering();
}
