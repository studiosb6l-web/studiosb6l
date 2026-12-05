(() => {
  'use strict';
  const windowRadius = 12;
  const phases = [1/4, 1/2, 3/4].map(phase => {
    const taps = Array.from({length:windowRadius*2}, (_, i) => {
      const t = i - windowRadius + 1 - phase;
      const window = .5 + .5*Math.cos(Math.PI*t/windowRadius);
      return Math.sin(Math.PI*t)/(Math.PI*t)*window;
    });
    const sum = taps.reduce((total,tap)=>total+tap,0);
    return taps.map(tap=>tap/sum);
  });

  // Independent of output volume. Estimate inter-sample peaks of decoded PCM
  // with three interpolated phases plus the original sample (4x total).
  function measure(channels, sampleRate, seconds) {
    return channels.map(samples => {
      const time = Math.max(0,Math.min(seconds,(samples.length-1)/sampleRate));
      const start = Math.floor(time*5 + 1e-8)*sampleRate/5;
      const end = start + sampleRate/5;
      let peak = 0;
      const first = Math.min(samples.length - 1, Math.round(start));
      const last = Math.min(samples.length, Math.round(end));
      for (let i = Math.max(0,first); i < last; i++) {
        peak = Math.max(peak,Math.abs(samples[i]));
        const offset = i - windowRadius + 1;
        for (const phase of phases) {
          let interpolated = 0;
          for (let n = 0; n < phase.length; n++) interpolated += (samples[offset+n] ?? 0) * phase[n];
          peak = Math.max(peak,Math.abs(interpolated));
        }
      }
      return Math.max(-60,20*Math.log10(peak));
    });
  }

  function connect(root) {
    const meter = globalThis.B6LTruePeak;
    const canvas = root.querySelector('[data-peak-canvas]');
    const input = root.querySelector('[data-peak-file]');
    const audio = root.querySelector('[data-peak-audio]');
    const output = root.querySelector('[data-peak-reading]');
    if (!meter || !canvas) return;
    const pt = document.documentElement.lang.startsWith('pt');
    const reading = {channels:pt?['E','D']:['L','R'],current:[],maximum:[]};
    const redraw = meter.watch(canvas, reading);
    if (!input || !audio || !output) return;
    const format = new Intl.NumberFormat(pt?'pt-PT':'en',{minimumFractionDigits:2,maximumFractionDigits:2});
    const message = (en, portuguese)=>{output.textContent=pt?portuguese:en;};
    let buffer, url, revision = 0, lastWindow = -1;

    function update() {
      if (!buffer) return;
      const window = Math.floor(audio.currentTime * 5);
      if (window === lastWindow && !audio.ended) return;
      lastWindow = window;
      const left = buffer.getChannelData(0);
      const right = buffer.numberOfChannels === 1 ? left : buffer.getChannelData(1);
      reading.current = measure([left,right],buffer.sampleRate,audio.currentTime);
      reading.maximum = reading.current.map((value,i)=>Math.max(value,reading.maximum[i]??-60));
      const levels = values=>meter.readLevels(values,reading.channels,value=>format.format(value));
      const current = (pt?'Atual · ':'Current · ') + levels(reading.current);
      const max = (pt?'Máx. observado · ':'Observed max · ') + levels(reading.maximum);
      const over = reading.maximum.some(value=>value>9)?(pt?' · Acima da escala':' · Above scale'):'';
      output.textContent = current + '\n' + max + over;
      redraw();
    }
    audio.addEventListener('timeupdate', update);
    audio.addEventListener('seeked', update);
    audio.addEventListener('ended', update);
    input.addEventListener('change',async()=>{
      if (input.disabled) return;
      const file = input.files?.[0];
      if (!file) return;
      const selection = ++revision;
      buffer = undefined;
      audio.pause();
      audio.removeAttribute('src');
      if (url) URL.revokeObjectURL(url);
      url = undefined;
      audio.hidden = true;
      lastWindow = -1;
      reading.current = [];
      reading.maximum = [];
      redraw();
      try {
        if (!/\.mp3$/i.test(file.name) || file.size === 0 || file.size > 20_000_000) throw Error('Invalid MP3 file');
        const data = await file.arrayBuffer();
        const header = new Uint8Array(data,0,Math.min(3,data.byteLength));
        const hasId3 = header[0]===73 && header[1]===68 && header[2]===51;
        const hasMpegSync = header[0]===255 && (header[1]&0xe0)===0xe0 && (header[1]&6)===2;
        if (!hasId3 && !hasMpegSync) throw Error('Invalid MP3 header');
        const context = new OfflineAudioContext(1,1,48000);
        const decoded = await context.decodeAudioData(data);
        if (!decoded.length || decoded.numberOfChannels > 2) throw Error('Invalid decoded MP3');
        if (selection !== revision || input.disabled) return;
        buffer = decoded;
        url = URL.createObjectURL(file);
        audio.src = url;
        audio.hidden = false;
        audio.load();
        update();
      } catch {
        if (selection === revision) message('Choose a valid MP3 up to 20 MB.','Escolhe um MP3 válido de até 20 MB.');
      }
    });
    window.addEventListener('pagehide',event=>{if(!event.persisted&&url)URL.revokeObjectURL(url);});
  }

  document.querySelectorAll('[data-peak-source]').forEach(connect);
  globalThis.B6LLocalTruePeak = Object.freeze({measure});
})();
