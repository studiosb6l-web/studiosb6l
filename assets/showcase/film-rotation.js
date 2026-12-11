(() => {
  'use strict';
  const area = document.querySelector('[data-b6l-film-rotation]');
  if (!area) return;
  const button = area.querySelector('[data-rotation-toggle]');
  if (!button) return;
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
  const middle = area.querySelector('#return-to-atlantis-film');
  if (!row || !middle) return;
  const extraCard = area.querySelector('[data-rotation-extra]')?.content.firstElementChild?.cloneNode(true);
  if (extraCard) {
    extraCard.hidden = true;
    row.append(extraCard);
  }
  const clips = [...row.querySelectorAll('video[data-rotation-clip]')];
  const cards = clips.map(clip => clip.closest('article'));
  if (clips.length < 2 || cards.some(card => !card)) return;
  const plaques = [...(area.closest('.b6l-screen-wrap') || area).querySelectorAll('[data-ad-plaque]')];
  const adLabel = { en:'Advertising', pt:'Publicidade', es:'Publicidad', fr:'Publicité', de:'Werbung', ja:'広告', zh:'广告', ar:'إعلانات', ru:'Реклама', uk:'Реклама' };
  let enabled = !preference.matches;
  let visible = false;
  let first = 0;
  let requested = 0;
  let starting = false;
  const centerVideo = middle.querySelector('video');
  if (!centerVideo) return;
  const allVideos = [...clips, centerVideo];
  const activeClips = () => [clips[first], clips[(first + 1) % clips.length]];
  const internalPause = new WeakSet();
  const finished = new Set();
  const canPlay = () => visible && !document.hidden;
  function paint() {
    const lang = (document.documentElement.lang || 'en').toLowerCase().split('-')[0];
    button.textContent = (copy[lang] || copy.en)[enabled ? 1 : 0];
    plaques.forEach(plaque => { plaque.textContent = adLabel[lang] || adLabel.en; });
    const featureText = featurePlay?.querySelector('span');
    if (featureText) featureText.textContent = featureLabel[lang] || featureLabel.en;
  }
  function stopVideo(video) {
    if (video.paused) return;
    internalPause.add(video);
    video.pause();
  }
  function suspend() {
    if (featureVideo) stopVideo(featureVideo);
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
    if (!enabled || !canPlay()) return;
    startFeature();
    if (starting) return;
    const pending = [...activeClips(), centerVideo].filter(clip => clip.paused && !finished.has(clip));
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
      if (!enabled || !activeClips().includes(clip)) return;
      finished.add(clip);
      if (!activeClips().every(video => finished.has(video))) return;
      finished.clear();
      first = (first + 1) % clips.length;
      const second = (first + 1) % clips.length;
      cards.forEach((card, index) => { card.hidden = index !== first && index !== second; });
      row.insertBefore(cards[first], middle);
      row.append(cards[second]);
      activeClips().forEach(video => { video.currentTime = 0; video.muted = true; });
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
  const feature = document.querySelector('#afrika-mama-yangu-video');
  const featureVideo = feature?.querySelector('video');
  const featurePlay = feature?.querySelector('[data-feature-play]');
  const featureLabel = { en:'Play film', pt:'Ver filme', es:'Ver película', fr:'Voir le film', de:'Film abspielen', ja:'映像を再生', zh:'播放影片', ar:'تشغيل الفيلم', ru:'Смотреть фильм', uk:'Дивитися фільм' };
  const audible = featureVideo ? [...allVideos, featureVideo] : allVideos;
  audible.forEach(clip => clip.addEventListener('volumechange', () => {
    if (clip.muted || clip.volume === 0) return;
    audible.forEach(other => { if (other !== clip && !other.muted) other.muted = true; });
  }));
  let featurePreparation;
  let featureStarting = false;
  function prepareFeature() {
    if (featureVideo.src) return Promise.resolve();
    if (featurePreparation) return featurePreparation;
    featurePlay.disabled = true;
    const signal = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(20000) : undefined;
    featurePreparation = Promise.all([0, 1, 2].map(async index => {
      const response = await fetch('/assets/showcase/afrika-mama-yangu-part-' + index + '.bin', {signal});
      if (!response.ok) throw new Error('Film unavailable');
      return response.arrayBuffer();
    })).then(parts => {
      featureVideo.src = URL.createObjectURL(new Blob(parts, {type:'video/mp4'}));
      featureVideo.controls = true;
      featurePlay.hidden = true;
    }).catch(error => {
      featurePreparation = undefined;
      featurePlay.disabled = false;
      throw error;
    });
    return featurePreparation;
  }
  function startFeature() {
    if (!featureVideo || !featurePlay || !featureVideo.paused || featureStarting) return;
    featureStarting = true;
    prepareFeature().then(() => {
      if (!enabled || !canPlay() || !featureVideo.paused) return;
      if (featureVideo.ended) featureVideo.currentTime = 0;
      featureVideo.muted = true;
      return featureVideo.play();
    }).catch(() => { /* The showcase can still play if this film is unavailable. */ })
      .finally(() => { featureStarting = false; });
  }
  featurePlay?.addEventListener('click', async () => {
    if (!featureVideo || featurePlay.disabled) return;
    try {
      await prepareFeature();
      featureVideo.muted = true;
      await featureVideo.play();
    } catch { /* The direct 4K link remains available. */ }
  });
  featureVideo?.addEventListener('pause', () => {
    if (!internalPause.delete(featureVideo) && enabled && !featureVideo.ended) stop();
  });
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
    }, { threshold: 0.01 }).observe(area.closest('.b6l-screen-wrap') || area);
  } else {
    enabled = false;
  }
  new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ['lang'] });
  paint();
  button.hidden = false;
})();
