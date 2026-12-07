(() => {
  'use strict';
  const base = '/assets/arrival/';
  const duration = 11000;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const languages = {
    en: ['Skip', 'Turn sound on', 'Mute'],
    pt: ['Saltar', 'Ativar som', 'Silenciar'],
    es: ['Saltar', 'Activar sonido', 'Silenciar'],
    fr: ['Passer', 'Activer le son', 'Couper le son'],
    de: ['Überspringen', 'Ton einschalten', 'Stumm'],
    ar: ['تخطٍّ', 'تشغيل الصوت', 'كتم الصوت'],
    ja: ['スキップ', '音声をオン', '消音'],
    zh: ['跳过', '开启声音', '静音'],
    ru: ['Пропустить', 'Включить звук', 'Выключить звук'],
    uk: ['Пропустити', 'Увімкнути звук', 'Вимкнути звук']
  };
  const captions = {
    en: 'Embark on a journey through the world of music.',
    pt: 'Embarque nesta viagem pelo mundo da música.',
    es: 'Embárcate en un viaje por el mundo de la música.',
    fr: 'Embarquez pour un voyage dans le monde de la musique.',
    de: 'Begib dich auf eine Reise durch die Welt der Musik.',
    ar: 'انطلق في رحلة عبر عالم الموسيقى.',
    ja: '音楽の世界をめぐる旅へ。',
    zh: '开启探索音乐世界的旅程。',
    ru: 'Отправьтесь в путешествие по миру музыки.',
    uk: 'Вирушайте в подорож світом музики.'
  };
  const locale = () => (document.documentElement.lang || 'en').toLowerCase().split('-')[0];
  const labels = () => languages[locale()] || languages.en;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const ease = (x) => {const a = clamp(x); return a*a*a*(10+a*(-15+6*a));};
  let active;
  function show() {
    if (active || motion.matches || document.hidden || !['/', '/index.html'].includes(location.pathname)) return;
    const root = document.createElement('div');
    root.id = 'b6l-arrival';
    const visual = document.createElement('div');
    visual.className = 'b6l-arrival-visual';
    visual.setAttribute('aria-hidden', 'true');
    const makeImage = (cls, url) => {
      const img = document.createElement('img');
      img.alt = '';
      img.className = 'b6l-arrival-' + cls;
      img.decoding = 'async';
      img.src = base + url;
      return img;
    };
    const plane = makeImage('plane', 'aircraft.webp');
    const cloudA = makeImage('cloud', 'cloud.webp');
    const cloudB = makeImage('cloud', 'cloud.webp');
    const crest = makeImage('crest', 'crest.webp');
    const caption = document.createElement('span');
    caption.className = 'b6l-arrival-line';
    visual.append(plane, cloudA, cloudB, crest, caption);
    const controls = document.createElement('div');
    controls.className = 'b6l-arrival-controls';
    const skip = document.createElement('button');
    const sound = document.createElement('button');
    skip.type = sound.type = 'button';
    const labelOn = () => { const [skipText, on, off] = labels(); skip.textContent = skipText; sound.textContent = audible ? off : on; caption.textContent = captions[locale()] || captions.en; };
    let audible = false, audio, timer, request, start;
    let ended = false, hasStartedAudio = false;
    let lastLayout = -Infinity, clearBottom = Infinity;
    const cleanup = () => {
      if (ended) return;
      ended = true;
      if (timer) clearTimeout(timer);
      if (request) cancelAnimationFrame(request);
      observer.disconnect();
      if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onHidden);
      motion.removeEventListener?.('change', onMotion);
      window.removeEventListener('pagehide', cleanup);
      root.remove();
      active = null;
    };
    const onKey = (event) => { if (event.key === 'Escape') cleanup(); };
    const onHidden = () => { if (document.hidden) cleanup(); };
    const onMotion = () => { if (motion.matches) cleanup(); };
    active = cleanup;
    skip.addEventListener('click', cleanup);
    sound.addEventListener('click', async () => {
      if (ended || start == null) return;
      if (audio && !audio.paused) { audio.pause(); audible = false; labelOn(); return; }
      if (!audio) {
        audio = new Audio();
        audio.preload = 'none';
        audio.src = base + 'theatrical-vicious-circle-intro.mp3';
        const align = () => {
          if (start != null && !ended && Number.isFinite(audio.duration)) {
            const elapsed = (performance.now() - start) / 1000;
            if (elapsed < audio.duration - .18 && Math.abs(audio.currentTime-elapsed) > .3) audio.currentTime = elapsed;
          }
        };
        audio.addEventListener('loadedmetadata', align);
        audio.addEventListener('playing', () => { if (!ended && !hasStartedAudio) { hasStartedAudio = true; align(); } });
        audio.addEventListener('ended', () => { audible = false; labelOn(); });
      } else if (Number.isFinite(audio.duration)) audio.currentTime = Math.min(audio.duration-.05, (performance.now()-start)/1000);
      try {
        await audio.play();
        if (ended) {audio.pause(); return;}
        audible = true;
      } catch {
        audible = false;
      }
      labelOn();
    });
    controls.append(sound, skip);
    root.append(visual, controls);
    labelOn();
    const observer = new MutationObserver(labelOn);
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHidden);
    motion.addEventListener?.('change', onMotion);
    window.addEventListener('pagehide', cleanup, {once:true});
    const opacity = (item, value) => {item.style.opacity = String(clamp(value));};
    const place = (item, x, y, scale, tilt = 0, roll = 0) => {
      item.style.transform = 'translate3d(calc(-50% + '+x+'px),calc(-50% + '+y+'px),0) perspective(650px) rotateY('+tilt+'deg) rotateZ('+roll+'deg) scale('+ Math.max(.001,scale) +')';
    };
    function frame(stamp) {
      if (ended) return;
      const t = (stamp - start)/1000;
      if (t >= duration/1000) {cleanup(); return;}
      const h = Math.min(root.clientHeight || innerHeight, 1000);
      if (stamp-lastLayout > 240) {
        const consent = document.getElementById('b6l-consent-panel');
        clearBottom = consent ? consent.getBoundingClientRect().top : Infinity;
        lastLayout = stamp;
      }
      const available = Math.min(h, clearBottom);
      const up = ease((t-2.53)/1.6), progress = clamp(t/3.89);
      place(plane, 8*Math.sin(Math.PI*progress), h*.275 - (h*.265+115)*up, .065+.15*progress+.84*progress**2.25, 0, -3+3*ease(t/2.5));
      opacity(plane, ease((t-.35)/.78)*(1-ease((t-4.1)/.2)));
      const part = ease((t-.66)/2.65);
      const mist = ease(t/.31)*(1-ease((t-1.42)/2.26));
      const off = Math.min(285, innerWidth*.49);
      place(cloudA,-off*(.26+part*.85),h*(.25+.026*part),.98+part*.23,0,-12);
      place(cloudB,off*(.23+part*.88),h*(.255-.028*part),.92+part*.23,0,11);
      opacity(cloudA,.91*mist);
      opacity(cloudB,.95*mist);
      const fall = clamp((t-3.54)/2.06), surge = ease((t-5.6)/1.49);
      const rest = ease((t-7.75)/1.2);
      const landing = Math.min(h*.496, Math.max(90, available*.62));
      const crestWidth = Math.min(490, Math.max(250, root.clientWidth*.73));
      const crestSpace = Math.max(.22, Math.min(1, (available-landing-49)/(crestWidth*.49)));
      place(crest,-11*Math.sin(fall*Math.PI),h*.111+(landing-h*.111)*fall**1.77-2*surge,
        (.080+.255*fall**2+.675*surge-.075*rest)*crestSpace,
        46*Math.sin(fall*Math.PI*2)*(1-.32*fall)+8*(surge-rest),
        17*Math.sin(fall*Math.PI*2.35)*(1-fall));
      const fade = 1-ease((t-10.56)/.42);
      opacity(crest,ease((t-3.55)/.18)*fade);
      caption.style.top = Math.min(available-27, landing+crestWidth*.46*crestSpace+18)+'px';
      const sloganIn = ease((t-7.18)/.38);
      caption.style.transform = 'translate(-50%,-50%) perspective(570px) translateZ('+ (-116*(1-sloganIn)) +'px) rotateX('+ (15*(1-sloganIn)) +'deg)';
      opacity(caption,sloganIn*fade);
      request = requestAnimationFrame(frame);
    }
    const ready = (img) => img.decode ? img.decode() : new Promise((ok, no) => {
      if (img.complete) { img.naturalWidth ? ok() : no(); return; }
      img.addEventListener('load',ok,{once:true}); img.addEventListener('error',no,{once:true});
    });
    timer = setTimeout(cleanup, 2600);
    Promise.all([plane, cloudA, crest].map(ready)).then(() => {
      if (ended || document.hidden) {cleanup(); return;}
      clearTimeout(timer);
      document.body.append(root);
      observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
      start = performance.now();
      timer = setTimeout(cleanup,duration+100);
      request = requestAnimationFrame(frame);
    }, cleanup);
  }
  window.addEventListener('pageshow', (event) => {if (event.persisted) show();});
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',show,{once:true});
  else show();
})();
