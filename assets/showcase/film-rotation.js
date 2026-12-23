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
  for (const template of area.querySelectorAll('[data-rotation-extra]')) {
    const card = template.content.firstElementChild?.cloneNode(true);
    if (card) {
      card.hidden = true;
      row.append(card);
    }
  }
  const clips = [...row.querySelectorAll('video[data-rotation-clip]')];
  const cards = clips.map(clip => clip.closest('article'));
  const centerVideo = middle.querySelector('video');
  if (clips.length < 2 || !centerVideo || cards.some(card => !card)) return;
  const plaques = [...(area.closest('.b6l-screen-wrap') || area).querySelectorAll('[data-ad-plaque]')];
  const adLabel = { en:'Advertising', pt:'Publicidade', es:'Publicidad', fr:'Publicité', de:'Werbung', ja:'広告', zh:'广告', ar:'إعلانات', ru:'Реклама', uk:'Реклама' };
  const feature = document.querySelector('#afrika-mama-yangu-video');
  const featureVideo = feature?.querySelector('video');
  const featurePlay = feature?.querySelector('[data-feature-play]');
  const featureLabel = { en:'Play film', pt:'Ver filme', es:'Ver película', fr:'Voir le film', de:'Film abspielen', ja:'映像を再生', zh:'播放影片', ar:'تشغيل الفيلم', ru:'Смотреть фильм', uk:'Дивитися фільм' };
  const independent = [centerVideo, featureVideo].filter(Boolean);
  const knownVideos = [...clips, ...independent];
  const internalPause = new WeakSet();
  const autoVisible = new Set();
  const autoOwned = new Set();
  const manualPaused = new Set();
  const pendingOwned = new Set();
  const unavailable = new Set();
  let active = Math.max(0, cards.findIndex(card => card.hasAttribute('data-first-promo')));
  let enabled = !preference.matches && 'IntersectionObserver' in window;
  let visible = false;
  let requested = 0;
  let starting = false;
  const bella = clips.find(clip => clip.hasAttribute('data-bella-parts'));
  const bellaStatus = bella?.parentElement.querySelector('[data-bella-status]');
  const bellaLoadingLabel = { en:'Loading film…', pt:'A carregar o vídeo…', es:'Cargando vídeo…', fr:'Chargement de la vidéo…', de:'Video wird geladen…', ja:'映像を読み込み中…', zh:'正在加载视频…', ar:'جارٍ تحميل الفيديو…', ru:'Загрузка видео…', uk:'Завантаження відео…' };
  let bellaLoading;
  function preparePromo(clip) {
    if (clip !== bella || clip.src) return Promise.resolve();
    if (bellaLoading) return bellaLoading;
    if (bellaStatus) {
      const lang = (document.documentElement.lang || 'en').toLowerCase().split('-')[0];
      bellaStatus.textContent = bellaLoadingLabel[lang] || bellaLoadingLabel.en;
      bellaStatus.hidden = false;
    }
    const signal = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(60000) : undefined;
    bellaLoading = Promise.all(Array.from({length:6}, async (_, index) => {
      const response = await fetch('/assets/showcase/bella-cosi-bella-gala-part-' + index + '.bin', {signal});
      if (!response.ok) throw new Error('Film unavailable');
      return response.arrayBuffer();
    })).then(parts => {
      if (parts.reduce((sum, part) => sum + part.byteLength, 0) !== 19530854) throw new Error('Incomplete film');
      clip.src = URL.createObjectURL(new Blob(parts, {type:'video/mp4'}));
    }).finally(() => {
      bellaLoading = undefined;
      if (bellaStatus) bellaStatus.hidden = true;
    });
    return bellaLoading;
  }

  function paint() {
    const lang = (document.documentElement.lang || 'en').toLowerCase().split('-')[0];
    button.textContent = (copy[lang] || copy.en)[enabled ? 1 : 0];
    button.setAttribute('aria-pressed', String(enabled));
    plaques.forEach(plaque => { plaque.textContent = adLabel[lang] || adLabel.en; });
    const text = featurePlay?.querySelector('span');
    if (text) text.textContent = featureLabel[lang] || featureLabel.en;
  }
  function stopVideo(video) {
    if (!video.paused) {
      internalPause.add(video);
      video.pause();
    }
  }
  function suspend() {
    requested++;
    starting = false;
    clips.forEach(stopVideo);
  }
  function suspendOwned(video) {
    if (!autoOwned.delete(video)) return;
    stopVideo(video);
  }
  function stop() {
    enabled = false;
    suspend();
    independent.forEach(suspendOwned);
    paint();
  }
  function select(index) {
    suspend();
    active = index;
    cards.forEach((card, i) => { card.hidden = i !== index; });
    row.insertBefore(cards[index], middle);
  }
  function advance() {
    for (let distance = 1; distance <= clips.length; distance++) {
      const index = (active + distance) % clips.length;
      const clip = clips[index];
      if (unavailable.has(clip)) continue;
      select(index);
      clip.currentTime = 0;
      clip.muted = true;
      start();
      return;
    }
    suspend();
  }
  function start() {
    if (!enabled || !visible || document.hidden || starting) return;
    const clip = clips[active];
    if (unavailable.has(clip)) return advance();
    if (!clip.paused) return;
    if (clip.ended) clip.currentTime = 0;
    const request = ++requested;
    starting = true;
    preparePromo(clip).catch(error => {
      unavailable.add(clip);
      throw error;
    }).then(() => {
      if (request === requested && enabled && visible && !document.hidden) return clip.play();
    }).then(() => {
      if (request === requested) starting = false;
    }).catch(error => {
      if (request !== requested) return;
      if (error?.name === 'NotSupportedError') unavailable.add(clip);
      if (unavailable.has(clip)) advance();
      else if (error?.name === 'NotAllowedError') suspend();
      else stop();
    });
  }
  clips.forEach((clip, index) => {
    clip.addEventListener('ended', () => {
      if (index === active && enabled) advance();
    });
    clip.addEventListener('error', () => {
      unavailable.add(clip);
      if (enabled && index === active) advance();
    });
    clip.addEventListener('play', () => {
      if (index !== active || document.hidden) { stopVideo(clip); return; }
    });
    clip.addEventListener('pause', () => {
      if (!internalPause.delete(clip) && enabled && index === active && !clip.ended) stop();
    });
  });
  independent.forEach(video => {
    video.addEventListener('play', () => {
      if (video === featureVideo && featurePlay) featurePlay.hidden = true;
      if (!autoOwned.has(video)) stop();
    });
    video.addEventListener('pause', () => {
      if (internalPause.delete(video)) return;
      if (autoOwned.delete(video) && !video.ended) manualPaused.add(video);
    });
  });
  const allowOwnedAuto = () => enabled && !preference.matches && !document.hidden &&
    !navigator.connection?.saveData && !['slow-2g','2g'].includes(navigator.connection?.effectiveType);
  async function startOwned(video) {
    if (!allowOwnedAuto() || !autoVisible.has(video) || manualPaused.has(video) ||
        pendingOwned.has(video) || !video.paused || video.error) return;
    pendingOwned.add(video);
    try {
      if (video === featureVideo) await prepareFeature();
      if (!allowOwnedAuto() || !autoVisible.has(video) || manualPaused.has(video) || !video.paused) return;
      video.muted = true;
      autoOwned.add(video);
      await video.play();
      if (!allowOwnedAuto() || !autoVisible.has(video)) suspendOwned(video);
    } catch {
      autoOwned.delete(video);
      manualPaused.add(video);
      if (video === featureVideo && featurePlay) featurePlay.hidden = false;
    } finally { pendingOwned.delete(video); }
  }
  knownVideos.forEach(clip => clip.addEventListener('volumechange', () => {
    if (!clip.muted && clip.volume > 0) {
      knownVideos.forEach(other => { if (other !== clip && !other.muted) other.muted = true; });
    }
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
      featurePlay.disabled = false;
    }).catch(error => {
      featurePreparation = undefined;
      featurePlay.disabled = false;
      throw error;
    });
    return featurePreparation;
  }
  featurePlay?.addEventListener('click', async () => {
    if (!featureVideo || featurePlay.disabled) return;
    try {
      await prepareFeature();
      featureVideo.muted = true;
      await featureVideo.play();
    } catch { /* The direct 4K link remains available. */ }
  });
  button.addEventListener('click', () => {
    if (enabled) { stop(); return; }
    enabled = true;
    visible = true;
    manualPaused.clear();
    paint();
    start();
    autoVisible.forEach(startOwned);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { suspend(); independent.forEach(suspendOwned); independent.forEach(stopVideo); }
    else { start(); autoVisible.forEach(startOwned); }
  });
  preference.addEventListener?.('change', event => { if (event.matches) stop(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else suspend();
    }, { threshold: 0.01 }).observe(area);
    const ownedObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const video = entry.target;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.35) {
          autoVisible.add(video);
          void startOwned(video);
        } else {
          autoVisible.delete(video);
          suspendOwned(video);
        }
      }
    }, {threshold:[0,0.35]});
    independent.forEach(video => ownedObserver.observe(video));
  }
  navigator.connection?.addEventListener?.('change', () => {
    if (allowOwnedAuto()) autoVisible.forEach(startOwned);
    else independent.forEach(suspendOwned);
  });
  new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ['lang'] });
  select(active);
  area.setAttribute('data-single-promo', '');
  paint();
  button.hidden = false;
})();
