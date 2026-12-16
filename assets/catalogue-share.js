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
            widget.getCurrentSound(sound=>{ if (official(sound?.permalink_url)?.slug!==slug || !sound?.title) return; head.textContent=sound.title; target.title=sound.title; document.title=sound.title+' | STUDIOSB6L'; });
          });
        }
      }
    } else { msg.textContent='Escolhe uma faixa no catálogo da STUDIOSB6L.'; }
  }
})();
