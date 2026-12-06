const columns = 240;
const fftSize = 512;

export function analyse(buffer) {
  const left = buffer.getChannelData(0);
  const stereo = buffer.numberOfChannels > 1;
  const right = stereo ? buffer.getChannelData(1) : left;
  const wave = [], levels = [], balance = [];
  for (let n = 0; n < columns; n++) {
    const from = Math.floor(n * left.length / columns);
    const to = Math.floor((n + 1) * left.length / columns);
    let low = 0, high = 0, l2 = 0, r2 = 0;
    for (let i = from; i < to; i++) {
      low = Math.min(low, left[i], right[i]);
      high = Math.max(high, left[i], right[i]);
      l2 += left[i] ** 2;
      r2 += right[i] ** 2;
    }
    const rms = Math.sqrt((l2 + r2) / Math.max(1, 2 * (to - from)));
    wave.push([low, high]);
    levels.push(Math.max(0, 1 + 20 * Math.log10(rms) / 72));
    balance.push((r2 - l2) / (r2 + l2 || 1));
  }
  return {buffer, wave, levels, balance, stereo};
}

function spectrum({buffer}, time) {
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
  const offset = Math.max(0, Math.min(left.length - fftSize, Math.floor(time * buffer.sampleRate)));
  const samples = Float32Array.from({length: fftSize}, (_, i) =>
    (0.5 - 0.5 * Math.cos(2 * Math.PI * i / fftSize)) * ((left[offset + i] || 0) + (right[offset + i] || 0)) / 2);
  return Array.from({length: 48}, (_, band) => {
    const hz = 70 * 2 ** (band * 7 / 47);
    const phase = 2 * Math.PI * hz / buffer.sampleRate;
    let real = 0, imaginary = 0;
    for (let i = 0; i < fftSize; i++) {
      real += samples[i] * Math.cos(phase * i);
      imaginary += samples[i] * Math.sin(phase * i);
    }
    return Math.max(0, 1 + 20 * Math.log10(4 * Math.hypot(real, imaginary) / fftSize) / 72);
  });
}

export function paint(analysis, time, canvas) {
  const context = canvas.getContext('2d');
  const {width, height} = canvas;
  context.fillStyle = '#101725';
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#f2cb8e';
  context.font = 'bold 26px system-ui';
  context.fillText('STUDIOSB6L | Raio‑X', 26, 42);
  const bars = spectrum(analysis, time);
  const panels = [
    ['Forma de onda', analysis.wave],
    ['Nível RMS (−72 a 0 dBFS)', analysis.levels.map(value => [-1, 2 * value - 1])],
    ['Espectro local (70 Hz a 9 kHz)', bars.map(value => [-1, 2 * value - 1])],
    [analysis.stereo ? 'Balanço estéreo (L / R)' : 'Balanço estéreo (mono)', analysis.balance.map(value => [0, value])],
  ];
  const panelHeight = (height - 66) / panels.length;
  for (const [index, [title, data]] of panels.entries()) {
    const top = 56 + index * panelHeight;
    const plotHeight = panelHeight - 33;
    const centre = top + 25 + plotHeight / 2;
    const span = width - 52;
    context.fillStyle = '#27354a';
    context.fillRect(26, top + 25, span, plotHeight);
    context.fillStyle = '#f7eedf';
    context.font = '18px system-ui';
    context.fillText(title, 26, top + 18);
    context.fillStyle = '#7ccbd3';
    const step = span / data.length;
    data.forEach(([low, high], i) => {
      const upper = Math.max(low, high);
      const lower = Math.min(low, high);
      context.fillRect(26 + i * step, centre - upper * plotHeight / 2,
        Math.max(1, step - 1), Math.max(1, (upper - lower) * plotHeight / 2));
    });
    if (index !== 2) {
      context.fillStyle = '#f2cb8e';
      context.fillRect(26 + Math.min(span - 2, span * time / analysis.buffer.duration), top + 25, 2, plotHeight);
    }
  }
}
