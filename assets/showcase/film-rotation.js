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
  let enabled = !preference.matches;
  let visible = false;
  let swapped = false;
  let requested = 0;
  let starting = false;
  let centerPlayer;
  let centerLoading = false;
  const iframe = middle.querySelector('#b6l-afrika-player');
  const internalPause = new WeakSet();
  const finished = new Set();
  const canPlay = () => visible && !document.hidden;
  function paint() {
    const lang = (document.documentElement.lang || 'en').toLowerCase().split('-')[0];
    button.textContent = (copy[lang] || copy.en)[enabled ? 1 : 0];
  }
  function stopVideo(video) {
    if (video.paused) return;
    internalPause.add(video);
    video.pause();
  }
  function startCenter() {
    if (!enabled || !canPlay() || !iframe) return;
    if (centerPlayer) {
      centerPlayer.mute();
      centerPlayer.playVideo();
      return;
    }
    if (centerLoading) return;
    centerLoading = true;
    const init = () => {
      if (!window.YT?.Player) return;
      new window.YT.Player(iframe, {
        events: {
          onReady(event) {
            centerPlayer = event.target;
            if (enabled && canPlay()) startCenter();
          }
        }
      });
    };
    if (window.YT?.Player) { init(); return; }
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      try { previous?.(); } finally { init(); }
    };
    const api = document.createElement('script');
    api.src = 'https://www.youtube.com/iframe_api';
    api.async = true;
    api.addEventListener('error', () => { centerLoading = false; }, { once: true });
    document.head.append(api);
  }
  function resume() {
    start();
    startCenter();
  }
  function suspend() {
    requested++;
    starting = false;
    clips.forEach(stopVideo);
    centerPlayer?.pauseVideo();
  }
  function stop() {
    enabled = false;
    suspend();
    paint();
  }
  function start() {
    if (!enabled || !canPlay() || starting) return;
    const pending = clips.filter(clip => clip.paused && !finished.has(clip));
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
    clip.addEventListener('volumechange', () => {
      if (clip.muted || clip.volume === 0) return;
      clips.forEach(other => { if (other !== clip && !other.muted) other.muted = true; });
    });
  });
  button.addEventListener('click', () => {
    if (enabled) { stop(); return; }
    enabled = true;
    visible = true;
    paint();
    resume();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
    else resume();
  });
  preference.addEventListener?.('change', event => { if (event.matches) stop(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      const wasVisible = visible;
      visible = entry.isIntersecting;
      if (!visible && enabled) suspend();
      else if (visible && !wasVisible) resume();
    }, { threshold: 0.1 }).observe(area);
  } else {
    enabled = false;
  }
  new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ['lang'] });
  paint();
  button.hidden = false;
})();
