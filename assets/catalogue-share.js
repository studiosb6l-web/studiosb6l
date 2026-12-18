(() => {
  'use strict';
  // Standalone listening pages share the platform viewport without changing the catalogue or homepage.
  if (document.querySelector('main.b6l-direct-listen') &&
      !document.querySelector('script[data-b6l-platform-layout]')) {
    const layout = document.createElement('script');
    layout.src = '/assets/platform-desktop-layout.js?v=1';
    layout.setAttribute('data-b6l-platform-layout', '');
    document.head.append(layout);
  }
  const base = 'https://www.studiosb6l.com';
  const words = {
    pt:['Partilhar','Copiar link','Link copiado. Cola-o onde quiseres.','O link está selecionado. Copia-o manualmente.','Partilhar playlist','Partilhar faixa','Mostrar link direto'],
    en:['Share','Copy link','Link copied.','The link is selected. Copy it manually.','Share playlist','Share track','Show direct link'],
    es:['Compartir','Copiar enlace','Enlace copiado.','El enlace está seleccionado. Cópialo manualmente.','Compartir lista','Compartir canción','Mostrar enlace directo'],
    fr:['Partager','Copier le lien','Lien copié.','Le lien est sélectionné. Copiez-le manuellement.','Partager la playlist','Partager le titre','Afficher le lien direct'],
    de:['Teilen','Link kopieren','Link kopiert.','Der Link ist markiert. Kopiere ihn manuell.','Playlist teilen','Titel teilen','Direktlink anzeigen'],
    ja:['共有','リンクをコピー','リンクをコピーしました。','選択されたリンクを手動でコピーしてください。','プレイリストを共有','曲を共有','直接リンクを表示'],
    zh:['分享','复制链接','链接已复制。','链接已选中，请手动复制。','分享播放列表','分享歌曲','显示直接链接'],
    ar:['مشاركة','نسخ الرابط','تم نسخ الرابط.','تم تحديد الرابط. انسخه يدويًا.','مشاركة قائمة التشغيل','مشاركة المقطع','عرض الرابط المباشر'],
    ru:['Поделиться','Скопировать ссылку','Ссылка скопирована.','Ссылка выделена. Скопируйте её вручную.','Поделиться плейлистом','Поделиться треком','Показать прямую ссылку'],
    uk:['Поділитися','Копіювати посилання','Посилання скопійовано.','Посилання виділено. Скопіюйте його вручну.','Поділитися плейлістом','Поділитися треком','Показати пряме посилання']
  };
  // The generated listening pages share one ten-language shell. Track data and
  // public share addresses remain identical in every locale.
  const listeningCopy = {
    pt:['Português','Navegação','Escolher idioma','Catálogo musical','Abrir no SoundCloud','Ver esta faixa na loja','Ouvir BANDA 6 LATINOS','Ouve a BANDA 6 LATINOS na STUDIOSB6L.','Ouve «{title}», da BANDA 6 LATINOS, na plataforma oficial STUDIOSB6L.','Capa de {title}','Leitor SoundCloud: {title}','Escolhe uma faixa no catálogo da STUDIOSB6L.'],
    en:['English','Navigation','Choose language','Music catalogue','Open in SoundCloud','View this track in the store','Listen to BANDA 6 LATINOS','Listen to BANDA 6 LATINOS on STUDIOSB6L.','Listen to “{title}” by BANDA 6 LATINOS on the official STUDIOSB6L platform.','Cover art for {title}','SoundCloud player: {title}','Choose a track from the STUDIOSB6L catalogue.'],
    es:['Español','Navegación','Elegir idioma','Catálogo musical','Abrir en SoundCloud','Ver esta canción en la tienda','Escuchar a BANDA 6 LATINOS','Escucha a BANDA 6 LATINOS en STUDIOSB6L.','Escucha «{title}», de BANDA 6 LATINOS, en la plataforma oficial STUDIOSB6L.','Portada de {title}','Reproductor de SoundCloud: {title}','Elige una canción del catálogo de STUDIOSB6L.'],
    fr:['Français','Navigation','Choisir la langue','Catalogue musical','Ouvrir sur SoundCloud','Voir ce titre dans la boutique','Écouter BANDA 6 LATINOS','Écoutez BANDA 6 LATINOS sur STUDIOSB6L.','Écoutez « {title} » de BANDA 6 LATINOS sur la plateforme officielle STUDIOSB6L.','Pochette de {title}','Lecteur SoundCloud : {title}','Choisissez un titre dans le catalogue STUDIOSB6L.'],
    de:['Deutsch','Navigation','Sprache wählen','Musikkatalog','Auf SoundCloud öffnen','Diesen Titel im Shop ansehen','BANDA 6 LATINOS anhören','Hör BANDA 6 LATINOS auf STUDIOSB6L.','Hör „{title}“ von BANDA 6 LATINOS auf der offiziellen Plattform STUDIOSB6L.','Cover von {title}','SoundCloud-Player: {title}','Wähle einen Titel aus dem Musikkatalog von STUDIOSB6L.'],
    ja:['日本語','ナビゲーション','言語を選択','音楽カタログ','SoundCloudで開く','ストアでこの曲を見る','BANDA 6 LATINOSを聴く','STUDIOSB6LでBANDA 6 LATINOSの音楽を聴く。','STUDIOSB6L公式サイトでBANDA 6 LATINOSの「{title}」を聴く。','{title}のカバー画像','SoundCloudプレーヤー：{title}','STUDIOSB6Lの音楽カタログから曲を選んでください。'],
    zh:['简体中文','导航','选择语言','音乐目录','在 SoundCloud 中打开','在商店查看此曲目','收听 BANDA 6 LATINOS','在 STUDIOSB6L 收听 BANDA 6 LATINOS。','在 STUDIOSB6L 官方平台收听 BANDA 6 LATINOS 的《{title}》。','《{title}》的封面','SoundCloud 播放器：{title}','请从 STUDIOSB6L 音乐目录中选择曲目。'],
    ar:['العربية','التنقل','اختر اللغة','كتالوج الموسيقى','فتح في SoundCloud','عرض هذا المقطع في المتجر','استمع إلى BANDA 6 LATINOS','استمع إلى BANDA 6 LATINOS على STUDIOSB6L.','استمع إلى «{title}» من BANDA 6 LATINOS على منصة STUDIOSB6L الرسمية.','غلاف «{title}»','مشغّل SoundCloud: {title}','اختر مقطعًا من كتالوج STUDIOSB6L.'],
    ru:['Русский','Навигация','Выбрать язык','Музыкальный каталог','Открыть в SoundCloud','Посмотреть трек в магазине','Слушать BANDA 6 LATINOS','Слушайте BANDA 6 LATINOS на STUDIOSB6L.','Слушайте «{title}» от BANDA 6 LATINOS на официальной платформе STUDIOSB6L.','Обложка «{title}»','Проигрыватель SoundCloud: {title}','Выберите трек из каталога STUDIOSB6L.'],
    uk:['Українська','Навігація','Обрати мову','Музичний каталог','Відкрити в SoundCloud','Переглянути трек у крамниці','Слухати BANDA 6 LATINOS','Слухайте BANDA 6 LATINOS на STUDIOSB6L.','Слухайте «{title}» від BANDA 6 LATINOS на офіційній платформі STUDIOSB6L.','Обкладинка «{title}»','Програвач SoundCloud: {title}','Оберіть трек з каталогу STUDIOSB6L.']
  };
  const supportedLocale = value => Object.hasOwn(listeningCopy,value);
  const localizeListening = () => {
    if (!/^\/ouvir(?:\/|$)/.test(location.pathname)) return null;
    const listen=document.querySelector('main.b6l-direct-listen');
    const nav=document.querySelector('header.top nav');
    const head=listen?.querySelector('h1');
    const brand=document.querySelector('header.top a.brand');
    if (!head || !nav || !brand) return null;
    const current=new URL(location.href);
    let lang=current.searchParams.get('lang');
    if (!supportedLocale(lang)) {
      try { lang=localStorage.getItem('b6l-language-manual') || localStorage.getItem('b6l-language'); } catch {}
    }
    if (!supportedLocale(lang)) lang='pt';
    const copy=listeningCopy[lang];
    document.documentElement.lang=lang;
    document.documentElement.dir=lang==='ar'?'rtl':'ltr';
    nav.setAttribute('aria-label',copy[1]);
    const menu=document.createElement('select');
    // Keep an explicit, accessible name even when the stylesheet is unavailable.
    menu.setAttribute('aria-label',copy[2]);
    menu.className='b6l-listen-language';
    for (const [locale, text] of Object.entries(listeningCopy)) {
      const option=document.createElement('option');
      option.value=locale; option.lang=locale; option.textContent=text[0];
      menu.append(option);
    }
    menu.value=lang;
    nav.append(menu);
    menu.addEventListener('change',()=>{
      if (!supportedLocale(menu.value)) return;
      try {
        for (const key of ['b6l-language-manual','b6l-language','b6l-lang']) localStorage.setItem(key,menu.value);
      } catch {}
      const next=new URL(location.href);
      next.searchParams.set('lang',menu.value);
      location.assign(next.href);
    });
    const passLocale = (anchor,text,isHome=false) => {
      if (!anchor) return;
      const url=new URL(anchor.href);
      if (isHome && ['ja','zh','ar','ru','uk'].includes(lang)) url.pathname='/'+lang+'.html';
      url.searchParams.set('lang',lang);
      if (current.searchParams.get('view')==='mobile') url.searchParams.set('view','mobile');
      anchor.href=url.href;
      if (text) anchor.textContent=text;
    };
    passLocale(brand,null,true);
    passLocale(nav.querySelector('a[href^="/catalogue.html"]'),copy[3]);
    passLocale(listen.querySelector('a[href^="/music-store.html"]'),copy[5]);
    const external=listen.querySelector('[data-b6l-external-listen]');
    if (external) external.textContent=copy[4];
    const note=listen.querySelector('[data-b6l-url-note]');
    if (note) note.textContent=copy[7];
    const frame=listen.querySelector('iframe.player');
    const cover=listen.querySelector('.b6l-listen-cover');
    const setMeta=(selector, value)=>{
      const el=document.querySelector(selector);
      if (el) el.content=value;
    };
    const format=(pattern,title)=>pattern.replace('{title}',()=>title);
    function titleForTrack(title) {
      // Only generated labels use translations; never translate titles provided by SoundCloud.
      head.textContent=title || copy[6];
      if (title) head.dir='auto';
      document.title=head.textContent+' | STUDIOSB6L';
      const desc=title?format(copy[8],title):copy[7];
      for (const selector of ['meta[name="description"]','meta[property="og:description"]','meta[name="twitter:description"]']) setMeta(selector,desc);
      for (const selector of ['meta[property="og:title"]','meta[name="twitter:title"]']) setMeta(selector,title?title+' | BANDA 6 LATINOS':copy[6]+' | STUDIOSB6L');
      if (cover) {
        cover.alt=format(copy[9],head.textContent);
        setMeta('meta[property="og:image:alt"]',cover.alt);
      }
      if (frame) frame.title=format(copy[10],head.textContent);
    }
    titleForTrack(note?null:head.textContent);
    return {lang,missing:copy[11],titleForTrack};
  };
  const listening=localizeListening();
  const labels = () => words[document.documentElement.lang.split('-')[0]] || words.en;
  const slugOk = s => /^[a-z0-9][a-z0-9-]{0,149}$/.test(s || '');
  const official = value => {
    try {
      const url = new URL(value), m = url.pathname.match(/^\/banda6latinos\/(sets\/)?([a-z0-9-]+)\/?$/);
      return url.origin === 'https://soundcloud.com' && m && slugOk(m[2]) ? { slug:m[2], list:!!m[1], url:url.origin + url.pathname.replace(/\/$/,'') } : null;
    } catch { return null; }
  };
  const special = { 'voce-me-enganou':'/obras/voce-me-enganou/', 'amanhece-no-samba-carnaval':'/obras/amanhece-no-samba/' };
  const linkFor = item => {
    if (item.list) return base+(special[item.slug] || '/ouvir/?playlist='+encodeURIComponent(item.slug));
    const store = window.b6lShareRoutes || {};
    return base+(special[item.slug] || (Object.hasOwn(store,item.slug) ? store[item.slug] : '/ouvir/?faixa='+encodeURIComponent(item.slug)));
  };
  function textEl(tag, props = {}) { return Object.assign(document.createElement(tag), props); }
  function controls(parent, getTarget, kind) {
    const box = textEl('div',{className:'b6l-link-share'});
    const actions = textEl('div',{className:'b6l-link-share-actions'});
    const share = textEl('button',{type:'button'});
    const copy = textEl('button',{type:'button'});
    const detail = textEl('details',{className:'b6l-link-share-direct'});
    const summary = textEl('summary');
    const field = textEl('input',{type:'url',readOnly:true});
    const status = textEl('p'); status.setAttribute('role','status');
    detail.append(summary,field); actions.append(share,copy); box.append(actions,detail,status); parent.append(box);
    const refresh = () => {
      const t=labels(), a=getTarget();
      box.hidden=!a;
      share.textContent=t[kind==='playlist'?4:kind==='track'?5:0]; copy.textContent=t[1];
      summary.textContent=t[6]; field.setAttribute('aria-label',t[6]);
      if ((a?.url || '') !== field.value) { field.value=a?.url || ''; status.textContent=''; detail.open=false; }
    };
    const manual = () => { detail.open=true; field.focus(); field.select(); status.textContent=labels()[3]; };
    const copyLink = async () => {
      refresh();
      if (!field.value) return;
      try { await navigator.clipboard.writeText(field.value); status.textContent=labels()[2]; }
      catch { manual(); }
    };
    copy.addEventListener('click', copyLink);
    share.addEventListener('click', async () => {
      refresh();
      const a=getTarget();
      if (!a) return;
      if (typeof navigator.share!=='function') { await copyLink(); return; }
      try { await navigator.share({ title:a.title, url:a.url }); }
      catch (error) { if (error?.name!=='AbortError') await copyLink(); }
    });
    refresh();
    return refresh;
  }
  const refreshers=[];
  for (const host of document.querySelectorAll('[data-b6l-static-share]')) {
    refreshers.push(controls(host,()=>({url:host.dataset.b6lStaticShare,title:document.querySelector('h1')?.textContent || document.title}),host.dataset.kind));
  }
  for (const host of document.querySelectorAll('[data-b6l-store-share]')) {
    const item=official(host.dataset.b6lStoreShare);
    if (item) refreshers.push(controls(host,()=>({url:linkFor(item),title:host.dataset.shareTitle}),'track'));
  }
  const wrap=document.getElementById('catalog-player-wrap');
  const holder=document.querySelector('[data-b6l-catalog-share]');
  if (wrap && holder) {
    const external=document.getElementById('catalog-player-external');
    const frame=document.getElementById('catalog-player');
    const title=document.getElementById('catalog-playing-title');
    let activeTrack=null, listeningSrc='';
    const updatePlaylist=controls(holder,()=>{
      const current=official(external.href);
      return current ? {url:linkFor(current), title:title.textContent} : null;
    },'playlist');
    const updateTrack=controls(holder,()=>activeTrack,'track');
    refreshers.push(updatePlaylist,updateTrack);
    function wireWidget() {
      if (!window.SC?.Widget || !frame.hasAttribute('src') || frame.src===listeningSrc) return;
      listeningSrc=frame.src;
      const expected=listeningSrc, widget=window.SC.Widget(frame), E=window.SC.Widget.Events;
      widget.unbind(E.PLAY);
      widget.bind(E.PLAY,()=>{
        widget.getCurrentSound(sound=>{
          if (frame.src!==expected) return;
          const item=official(sound?.permalink_url);
          activeTrack=item&&!item.list ? {url:linkFor(item),title:sound.title} : null;
          updateTrack();
        });
      });
    }
    const observer=new MutationObserver(()=>{
      activeTrack=null; updatePlaylist(); updateTrack();
      if (!frame.hasAttribute('src')) listeningSrc='';
      wireWidget();
    });
    observer.observe(external,{attributes:true,attributeFilter:['href']});
    observer.observe(frame,{attributes:true,attributeFilter:['src']});
    wireWidget();
  }
  new MutationObserver(()=>refreshers.forEach(fn=>fn())).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  const player=document.querySelector('[data-b6l-url-player]');
  if (player) {
    const q=new URLSearchParams(location.search);
    const playlist=q.get('playlist'), track=q.get('faixa');
    const isList=!!playlist, slug=playlist||track;
    const link=document.querySelector('[data-b6l-external-listen]');
    const head=document.querySelector('h1');
    const msg=document.querySelector('[data-b6l-url-note]');
    if (slugOk(slug)) {
      const item=official('https://soundcloud.com/banda6latinos/'+(isList?'sets/':'')+slug);
      const full=linkFor(item);
      if (full !== base+location.pathname+location.search && !full.includes('/ouvir/?')) {
        const destination=new URL(full);
        if(q.get('view')==='mobile')destination.searchParams.set('view','mobile');
        if(listening && (supportedLocale(q.get('lang')) || listening.lang!=='pt')) destination.searchParams.set('lang',listening.lang);
        destination.hash=location.hash||'';
        location.replace(destination.href);
      }
      else {
        const iframe=new URL('https://w.soundcloud.com/player/');
        iframe.searchParams.set('url',item.url); iframe.searchParams.set('auto_play','false'); iframe.searchParams.set('color','#d9b978');
        player.src=iframe; player.hidden=false; link.href=item.url; link.hidden=false;
        const target={url:full,title:'BANDA 6 LATINOS | STUDIOSB6L'};
        controls(document.querySelector('[data-b6l-url-share]'),()=>target,isList?'playlist':'track');
        if (window.SC?.Widget) {
          const widget=window.SC.Widget(player);
          widget.bind(window.SC.Widget.Events.READY,()=>{
            if (isList) return;
            widget.getCurrentSound(sound=>{ if (official(sound?.permalink_url)?.slug!==slug || !sound?.title) return; if (listening) listening.titleForTrack(sound.title); else { head.textContent=sound.title; document.title=sound.title+' | STUDIOSB6L'; } target.title=sound.title; });
          });
        }
      }
    } else { msg.textContent=listening?.missing || 'Escolhe uma faixa no catálogo da STUDIOSB6L.'; }
  }
})();
