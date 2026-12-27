(() => {
  'use strict';
  const base = '/assets/arrival/';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const step = 5.75;
  const labels = {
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
  const clamp = (x) => Math.min(1,Math.max(0,x));
  const ease = (x) => {const a=clamp(x);return a*a*(3-2*a);};
  const getLabels = () => labels[(document.documentElement.lang || 'en').toLowerCase().split('-')[0]] || labels.en;
  const appLaunch = () => navigator.standalone === true ||
    ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some(mode => matchMedia(`(display-mode: ${mode})`).matches);
  let active;
  function show() {
    if (active || appLaunch() || motion.matches || document.hidden || location.hash ||
        !['/', '/index.html'].includes(location.pathname) || navigator.connection?.saveData) return;
    const container = document.createElement('div');
    container.id = 'b6l-door-intro';
    container.setAttribute('data-curtain','');
    const video = document.createElement('video');
    video.setAttribute('aria-hidden','true');
    video.playsInline = true;
    video.preload = 'auto';
    video.disablePictureInPicture = true;
    video.disableRemotePlayback = true;
    video.tabIndex = -1;
    const portrait = matchMedia('(max-aspect-ratio: 1/1)').matches;
    video.src = base + (portrait ? 'door-mobile.mp4?v=1' : 'door-desktop.mp4?v=1');
    const mark = document.createElement('div');
    mark.className = 'b6l-door-mark';
    mark.setAttribute('aria-hidden','true');
    const crest = document.createElement('img');
    crest.alt = '';
    crest.decoding = 'async';
    crest.src = base + 'crest.webp';
    const slogan = document.createElement('span');
    slogan.className = 'b6l-door-slogan';
    slogan.lang = 'en';
    slogan.dir = 'ltr';
    slogan.textContent = 'Welcome to the world of music.';
    mark.append(crest,slogan);
    const controls = document.createElement('div');
    controls.className = 'b6l-door-controls';
    const sound = document.createElement('button');
    const skip = document.createElement('button');
    sound.type = skip.type = 'button';
    controls.append(sound,skip);
    container.append(video,mark,controls);
    let mutedByVisitor = false;
    try{mutedByVisitor=localStorage.getItem('b6l-door-sound')==='off';}catch{}
    video.muted = mutedByVisitor;
    let ended = false, started = false, raf, startup, deadline, stall;
    let lastLayout = -Infinity, safeEnd = Infinity;
    const refresh = () => {
      const [skipText,on,off]=getLabels();
      skip.textContent=skipText;
      sound.textContent=video.muted?on:off;
      sound.setAttribute('aria-pressed',String(!video.muted));
    };
    const observer = new MutationObserver(refresh);
    const stop = () => {
      if(ended) return;
      ended=true;
      clearTimeout(startup);
      clearTimeout(deadline);
      clearTimeout(stall);
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onHidden);
      document.removeEventListener('focusin', onFocus);
      window.removeEventListener('pagehide',stop);
      motion.removeEventListener?.('change',onMotion);
      video.pause();
      video.removeAttribute('src');
      video.load();
      container.remove();
      active=null;
    };
    const onKey=(event)=>{if(event.key==='Escape')stop();};
    const onHidden=()=>{if(document.hidden)stop();};
    const onMotion=()=>{if(motion.matches)stop();};
    const onFocus=(event)=>{if(container.hasAttribute('data-curtain')&&!container.contains(event.target))stop();};
    const abandonSlow=()=>{if(!ended)stall=setTimeout(stop,1800);};
    skip.addEventListener('click',stop);
    container.addEventListener('wheel',()=>{if(container.hasAttribute('data-curtain'))stop();},{passive:true});
    container.addEventListener('touchmove',()=>{if(container.hasAttribute('data-curtain'))stop();},{passive:true});
    sound.addEventListener('click',async()=>{
      video.muted=!video.muted;
      refresh();
      if(!video.muted) {
        try {await video.play();} catch {if(!ended){video.muted=true;refresh();try{await video.play();}catch{stop();}}}
      }
      if(!ended)try{localStorage.setItem('b6l-door-sound',video.muted?'off':'on');}catch{}
    });
    function update(stamp) {
      if(ended)return;
      const t=video.currentTime;
      if(t>=step && container.hasAttribute('data-curtain'))container.removeAttribute('data-curtain');
      if(t>step)video.style.opacity=String(1-ease((t-step)/1.22));
      if(stamp-lastLayout>240) {
        const panel=document.getElementById('b6l-consent-panel');
        safeEnd=panel?panel.getBoundingClientRect().top:container.clientHeight;
        lastLayout=stamp;
      }
      const h=container.clientHeight;
      const width=container.clientWidth;
      const center=Math.min(h*.447, Math.max(h*.31,safeEnd*.49));
      const maxMark=Math.max(50, Math.min(h*.37,(safeEnd-center-67)*1.33,320));
      const zoom=.78+.22*ease((t-6.02)/1.10);
      mark.style.top=center+'px';
      mark.style.transform='translate(-50%,-50%) scale('+zoom+')';
      crest.style.maxHeight=maxMark+'px';
      crest.style.maxWidth=Math.min(width*.69,390)+'px';
      mark.style.opacity=String(ease((t-6.13)/1.03)*(1-ease((t-10.12)/.77)));
      raf=requestAnimationFrame(update);
    }
    active=stop;
    refresh();
    document.body.append(container);
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    document.addEventListener('keydown',onKey);
    document.addEventListener('visibilitychange',onHidden);
    document.addEventListener('focusin',onFocus);
    window.addEventListener('pagehide',stop,{once:true});
    motion.addEventListener?.('change',onMotion);
    video.addEventListener('error',stop);
    video.addEventListener('ended',stop);
    video.addEventListener('waiting',()=>{clearTimeout(stall);if(started)abandonSlow();});
    video.addEventListener('playing',()=>{
      clearTimeout(stall);
      clearTimeout(startup);
      if(!started){started=true;raf=requestAnimationFrame(update);deadline=setTimeout(stop,12400);}
    });
    startup=setTimeout(stop,2700);
    // Browser consent remains authoritative. Never force autoplay with audio.
    video.play().then(refresh).catch(()=>{
      if(ended)return;
      video.muted=true;
      refresh();
      video.play().catch(stop);
    });
  }
  window.addEventListener('pageshow',event=>{if(event.persisted)show();});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',show,{once:true});
  else show();
})();
