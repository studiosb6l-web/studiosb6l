(() => {
  'use strict';
  const area = document.querySelector('[data-b6l-film-rotation]');
  if (!area) return;
  const clips = [...area.querySelectorAll('video[data-rotation-clip]')];
  const button = area.querySelector('[data-rotation-toggle]');
  if (clips.length !== 2 || !button) return;
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const copy = {
    en: ['Play videos', 'Pause videos'],
    pt: ['Reproduzir vídeos', 'Pausar vídeos'],
    es: ['Reproducir vídeos', 'Pausar vídeos'],
    fr: ['Lire les vidéos', 'Mettre les vidéos en pause'],
    de: ['Videos abspielen', 'Videos pausieren'],
    ja: ['動画を再生', '動画を一時停止'],
    zh: ['播放视频', '暂停视频'],
    ar: ['تشغيل الفيديوهات', 'إيقاف الفيديوهات مؤقتًا'],
    ru: ['Воспроизвести видео', 'Приостановить видео'],
    uk: ['Відтворити відео', 'Призупинити відео']
  };
  const row = area.querySelector('.b6l-screen-row');
  const middle = area.querySelector('#afrika-mama-yangu-video');
  const cards = clips.map(clip => clip.closest('article'));
  if (!row || !middle || cards.some(card => !card)) return;
  const plaques = [...(area.closest('.b6l-screen-wrap') || area).querySelectorAll('[data-ad-plaque]')];
  const adLabel = { en:'Advertising', pt:'Publicidade', es:'Publicidad', fr:'Publicité', de:'Werbung', ja:'広告', zh:'广告', ar:'إعلانات', ru:'Реклама', uk:'Реклама' };
  let enabled = !preference.matches;
  let visible = false;
  let swapped = false;
  let requested = 0;
  let starting = false;
  const centerVideo = middle.querySelector('video');
  if (!centerVideo) return;
  const allVideos = [...clips, centerVideo];
  let centerPreparation;
  let centerFailed = false;
  const internalPause = new WeakSet();
  const finished = new Set();
  const canPlay = () => visible && !document.hidden;
  function paint() {
    const lang = (document.documentElement.lang || 'en').toLowerCase().split('-')[0];
    button.textContent = (copy[lang] || copy.en)[enabled ? 1 : 0];
    plaques.forEach(plaque => { plaque.textContent = adLabel[lang] || adLabel.en; });
  }
  function stopVideo(video) {
    if (video.paused) return;
    internalPause.add(video);
    video.pause();
  }
  function suspend() {
    requested++;
    starting = false;
    allVideos.forEach(stopVideo);
  }
  function stop() {
    enabled = false;
    suspend();
    paint();
  }
  function start() {
    if (!enabled || !canPlay() || starting) return;
    if (!centerVideo.hasAttribute('src') && !centerFailed) {
      if (!centerPreparation) {
        const signal = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(12000) : undefined;
        centerPreparation = Promise.all([0, 1, 2].map(async index => {
          const response = await fetch('/assets/showcase/afrika-mama-yangu-part-' + index + '.bin', { signal });
          if (!response.ok) throw new Error('Film unavailable');
          return response.arrayBuffer();
        })).then(parts => {
          centerVideo.src = URL.createObjectURL(new Blob(parts, { type: 'video/mp4' }));
        }).catch(() => { centerFailed = true; }).then(start);
      }
      return;
    }
    const pending = allVideos.filter(clip => clip.paused && !finished.has(clip) && !(clip === centerVideo && centerFailed));
    if (!pending.length) return;
    const request = ++requested;
    starting = true;
    Promise.all(pending.map(clip => {
      clip.muted = true;
      if (clip.ended) clip.currentTime = 0;
      return clip.play();
    })).then(() => {
      if (request === requested) starting = false;
    }).catch(() => {
      if (request === requested && enabled && canPlay()) stop();
    });
  }
  clips.forEach(clip => {
    clip.addEventListener('ended', () => {
      if (!enabled) return;
      finished.add(clip);
      if (finished.size !== clips.length) return;
      finished.clear();
      swapped = !swapped;
      row.insertBefore(cards[swapped ? 1 : 0], middle);
      row.append(cards[swapped ? 0 : 1]);
      clips.forEach(video => { video.currentTime = 0; video.muted = true; });
      starting = false;
      start();
    });
    clip.addEventListener('play', () => {
      if (document.hidden) return stopVideo(clip);
      if (enabled && !clip.ended) finished.delete(clip);
    });
    clip.addEventListener('pause', () => {
      if (internalPause.delete(clip)) return;
      if (enabled && !clip.ended) stop();
    });
  });
  centerVideo.addEventListener('pause', () => {
    if (!internalPause.delete(centerVideo) && enabled && !centerVideo.ended) stop();
  });
  allVideos.forEach(clip => clip.addEventListener('volumechange', () => {
    if (clip.muted || clip.volume === 0) return;
    allVideos.forEach(other => { if (other !== clip && !other.muted) other.muted = true; });
  }));
  button.addEventListener('click', () => {
    if (enabled) { stop(); return; }
    enabled = true;
    visible = true;
    paint();
    start();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
    else start();
  });
  preference.addEventListener?.('change', event => { if (event.matches) stop(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      const wasVisible = visible;
      visible = entry.isIntersecting;
      if (!visible && enabled) suspend();
      else if (visible && !wasVisible) start();
    }, { threshold: 0.1 }).observe(area);
  } else {
    enabled = false;
  }
  new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ['lang'] });
  paint();
  button.hidden = false;
})();
