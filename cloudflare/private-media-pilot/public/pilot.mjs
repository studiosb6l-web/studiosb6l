import {analyse, paint} from './charts.mjs';
import {localVideoFormat, renderLocalRxVideo} from './local-video-renderer.mjs';

const element = id => document.getElementById(id);
const label = element('label-status');
const rx = element('rx-status');
const recording = element('recording');
const playback = element('playback');
const canvas = element('charts');
const track = element('track');
const audioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
let busy = false, recorder, microphone, captureTimer, take, selection;
const audioTypes = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];

function showQuota(result) {
  element('quota').textContent = result.ok ? `${result.remaining} de 10 utilizações disponíveis` : 'Acesso indisponível';
  for (const id of ['label-controls', 'rx-controls']) element(id).disabled = !result.ok;
}

async function allowance(action, operation) {
  const options = action ? {method: 'POST', headers: {
    'X-Pilot-Action': action, 'X-Pilot-Operation': operation,
  }} : {};
  const response = await fetch('/ensaio/api', {...options, cache: 'no-store', credentials: 'same-origin'});
  const info = await response.json();
  if (response.status === 403 || info.ok) showQuota(info);
  return info;
}

function stopTracks() {
  clearTimeout(captureTimer);
  microphone?.getTracks().forEach(mediaTrack => mediaTrack.stop());
  microphone = null;
}

function resetAudio(player, blob) {
  if (player.src.startsWith('blob:')) URL.revokeObjectURL(player.src);
  if (blob) player.src = URL.createObjectURL(blob);
  else player.removeAttribute('src');
  player.hidden = !blob;
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function exclusive(handler, status) {
  return async () => {
    if (busy) return;
    busy = true;
    try {
      await handler();
    } catch (error) {
      status.textContent = error.message || 'Tenta novamente.';
    } finally {
      busy = false;
    }
  };
}

async function requireAllowance(action, operation) {
  const result = await allowance(action, operation);
  if (!result.ok || (!action && result.remaining < 1))
    throw new Error(result.reason === 'quota_exhausted' || result.remaining === 0 ?
      'As 10 utilizações deste mês foram usadas.' : 'O acesso está indisponível. Tenta novamente.');
}

element('record').onclick = exclusive(async () => {
  const mimeType = audioTypes.find(type => globalThis.MediaRecorder?.isTypeSupported(type));
  if (!mimeType || !navigator.mediaDevices?.getUserMedia) throw new Error('O navegador precisa de acesso seguro ao microfone.');
  await requireAllowance();
  element('save').disabled = true;
  take = null;
  resetAudio(recording);
  const chunks = [];
  microphone = await navigator.mediaDevices.getUserMedia({audio: true});
  try {
    await requireAllowance();
    recorder = new MediaRecorder(microphone, {mimeType});
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    let failed = false;
    recorder.onerror = () => {
      failed = true;
      stopTracks();
      label.textContent = 'A gravação foi interrompida.';
    };
    recorder.onstop = () => {
      stopTracks();
      const blob = new Blob(chunks, {type: mimeType});
      take = !failed && blob.size ? {blob, operation: crypto.randomUUID()} : null;
      recorder = null;
      element('record').disabled = false;
      element('stop').disabled = true;
      element('save').disabled = !take;
      if (take) label.textContent = 'Gravação pronta para guardar.';
    };
    recorder.start(250);
    captureTimer = setTimeout(() => element('stop').click(), 360000);
    label.textContent = 'A gravar…';
    element('record').disabled = true;
    element('stop').disabled = false;
  } catch (error) {
    recorder = null;
    stopTracks();
    throw error;
  }
}, label);
element('stop').onclick = () => { if (recorder?.state === 'recording') recorder.stop(); };
element('save').onclick = exclusive(async () => {
  if (!take) return;
  await requireAllowance('studio_finalize', take.operation);
  const extension = take.blob.type.includes('mp4') ? 'm4a' : take.blob.type.includes('ogg') ? 'ogg' : 'webm';
  resetAudio(recording, take.blob);
  download(take.blob, 'studiosb6l-label.' + extension);
  take = null;
  element('save').disabled = true;
  label.textContent = 'Gravação disponível no dispositivo.';
}, label);

function redraw() {
  if (selection) paint(selection.analysis, playback.currentTime, canvas);
}
playback.ontimeupdate = redraw;
track.onchange = exclusive(async () => {
  selection = null;
  element('export').disabled = true;
  canvas.hidden = true;
  resetAudio(playback);
  const file = track.files[0];
  track.value = '';
  if (!file) return;
  if (!/\.(mp3|wav)$/i.test(file.name) || file.size > 20 * 1024 * 1024)
    throw new Error('Escolhe um MP3 ou WAV até 20 MB.');
  await requireAllowance();
  if (!audioContext) throw new Error('Este navegador não suporta análise de áudio.');
  const context = new audioContext();
  try {
    const buffer = await context.decodeAudioData(await file.arrayBuffer());
    if (buffer.duration > 360 || buffer.numberOfChannels > 2)
      throw new Error('Escolhe áudio mono ou estéreo até seis minutos.');
    selection = {analysis: analyse(buffer), operation: crypto.randomUUID()};
    resetAudio(playback, file);
    canvas.hidden = false;
    redraw();
    element('export').disabled = !localVideoFormat();
    rx.textContent = localVideoFormat() ? 'Análise concluída.' : 'Análise concluída. Este navegador não permite exportar vídeo.';
  } finally {
    await context.close();
  }
}, rx);
element('export').onclick = exclusive(async () => {
  if (!selection || recorder) throw new Error('Termina a gravação antes de exportar.');
  track.disabled = true;
  element('export').disabled = true;
  const {analysis, operation} = selection;
  playback.pause();
  try {
    await requireAllowance('rx', operation);
    rx.textContent = 'A criar o vídeo. Mantém esta página aberta.';
    const video = await renderLocalRxVideo({
      canvas, audioBuffer: analysis.buffer, fps: 15,
      draw: time => paint(analysis, time, canvas),
    });
    // The same operation can be checked again without consuming another use.
    await requireAllowance('rx', operation);
    download(video, 'studiosb6l-raio-x.' + (video.type.startsWith('video/mp4') ? 'mp4' : 'webm'));
    element('export').disabled = true;
    rx.textContent = 'Vídeo disponível no dispositivo.';
  } catch (error) {
    element('export').disabled = false;
    throw error;
  } finally {
    track.disabled = false;
    redraw();
  }
}, rx);

window.addEventListener('pagehide', stopTracks);
allowance().catch(() => showQuota({ok: false}));
