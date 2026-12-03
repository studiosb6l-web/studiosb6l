(() => {
  const film = document.getElementById('b6l-background-film');
  const toggle = document.getElementById('b6l-film-toggle');
  if (!film || !toggle || !film.canPlayType('video/mp4; codecs="avc1.42E01E"')) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const text = {
    en: ['Play background video', 'Pause background video'],
    pt: ['Reproduzir vídeo de fundo', 'Pausar vídeo de fundo'],
    es: ['Reproducir vídeo de fondo', 'Pausar vídeo de fondo'],
    fr: ['Lire la vidéo de fond', 'Mettre en pause la vidéo de fond'],
    it: ['Riproduci lo sfondo video', 'Metti in pausa lo sfondo video'],
    de: ['Hintergrundvideo abspielen', 'Hintergrundvideo pausieren'],
    ja: ['背景動画を再生', '背景動画を一時停止'], zh: ['播放背景视频', '暂停背景视频'],
    ar: ['تشغيل فيديو الخلفية', 'إيقاف فيديو الخلفية مؤقتًا'],
    ru: ['Воспроизвести фоновое видео', 'Приостановить фоновое видео'],
    uk: ['Відтворити фонове відео', 'Призупинити фонове відео']
  };
  const conserve = () => reduced.matches || connection?.saveData || /^(slow-2g|2g)$/.test(connection?.effectiveType || '');
  const firstScene = film.dataset.src;
  const chapters = firstScene?.endsWith('/reel-01.mp4')
    ? Array.from({ length: 6 }, (_, index) => firstScene.replace('reel-01.mp4', 'reel-0' + (index + 1) + '.mp4'))
    : [firstScene];
  let chapter = 0;
  let wanted = !conserve();
  let playing = false;
  function show() {
    const language = (document.documentElement.lang || 'en').toLowerCase().split('-')[0];
    toggle.textContent = (text[language] || text.en)[playing ? 1 : 0];
    document.body.classList.toggle('b6l-film-playing', playing);
  }
  async function sync() {
    if (!wanted || document.hidden) { film.pause(); return; }
    if (!film.hasAttribute('src')) film.src = chapters[chapter];
    film.muted = true;
    try { await film.play(); } catch { if (film.paused) { playing = false; show(); } }
  }
  film.addEventListener('playing', () => {
    if (!wanted || document.hidden) { film.pause(); return; }
    playing = true;
    show();
  });
  const reset = () => { playing = false; show(); };
  let resumeTimer;
  film.addEventListener('pause', () => {
    reset();
    clearTimeout(resumeTimer);
    // A brief browser interruption should not leave an otherwise visible page paused.
    if (wanted && !document.hidden && !conserve()) {
      resumeTimer = setTimeout(() => { if (film.paused && wanted && !document.hidden) void sync(); }, 600);
    }
  });
  film.addEventListener('ended', () => {
    chapter = (chapter + 1) % chapters.length;
    film.removeAttribute('src');
    if (wanted && !document.hidden) void sync();
  });
  film.addEventListener('error', () => {
    if (!film.getAttribute('src')) return;
    wanted = false;
    film.removeAttribute('src');
    reset();
  });
  toggle.addEventListener('click', () => { wanted = !playing; void sync(); });
  const checkPreference = () => { if (conserve()) { wanted = false; void sync(); } };
  reduced.addEventListener?.('change', checkPreference);
  connection?.addEventListener?.('change', checkPreference);
  document.addEventListener('visibilitychange', sync);
  new MutationObserver(show).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  show();
  toggle.hidden = false;
  window.addEventListener('pageshow', event => { if (event.persisted) void sync(); });
  const start = () => { if (wanted && !film.hasAttribute('src')) void sync(); };
  // Do not wait for newsletter embeds, banners or other unrelated network loads.
  if ('requestIdleCallback' in window) window.requestIdleCallback(start, { timeout: 1500 });
  else window.setTimeout(start, 300);
})();
