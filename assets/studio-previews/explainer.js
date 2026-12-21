(() => {
 'use strict';
 const catalog=globalThis.B6LPreviewCopy;
 if(!catalog)return;
 const root=document.querySelector('[data-studio-preview]');
 if(!root)return;
 const kind=root.dataset.studioPreview;
 const previewOnly=root.hasAttribute('data-preview-only');
 const labelPreviewStatus={"en": "Public studio tour. Recording and export take place in the studio.", "pt": "Visita pública ao estúdio. A gravação e a exportação são feitas dentro do estúdio.", "es": "Visita pública al estudio. La grabación y la exportación se hacen en el estudio.", "fr": "Visite publique du studio. L’enregistrement et l’export se font dans le studio.", "de": "Öffentlicher Studiorundgang. Aufnahme und Export erfolgen im Studio.", "ja": "公開スタジオツアー。録音と書き出しはスタジオ内で行います。", "zh": "公开录音室导览。录制和导出在录音室内进行。", "ar": "جولة عامة في الاستوديو. التسجيل والتصدير يتمان داخل الاستوديو.", "ru": "Открытая экскурсия по студии. Запись и экспорт выполняются в студии.", "uk": "Відкрита екскурсія студією. Запис та експорт виконуються у студії."};
 const defaultPreviewStatus={en:'Presentation only. Audio processing is not yet available.',pt:'Só apresentação. O processamento de áudio ainda não está disponível.',es:'Solo presentación. El procesamiento de audio aún no está disponible.',fr:'Présentation uniquement. Le traitement audio n’est pas encore accessible.',de:'Nur Vorschau. Die Audioverarbeitung ist noch nicht verfügbar.',ja:'紹介のみ。音声処理はまだ利用できません。',zh:'仅供演示。音频处理尚未开放。',ar:'عرض توضيحي فقط. معالجة الصوت غير متاحة بعد.',ru:'Только демонстрация. Обработка аудио пока недоступна.',uk:'Лише демонстрація. Обробка аудіо ще недоступна.'};
 if(!['label','mesa'].includes(kind))return;
 const previewStatus=kind==='label'?labelPreviewStatus:defaultPreviewStatus;
 const previewEnd={en:'Export options',pt:'Opções de exportação',es:'Opciones de exportación',fr:'Options d’exportation',de:'Exportoptionen',ja:'書き出し形式',zh:'导出选项',ar:'خيارات التصدير',ru:'Параметры экспорта',uk:'Варіанти експорту'};
 const starts=[0,9,18,27], end=36;
 const make=(tag,cls)=>{const a=document.createElement(tag);if(cls)a.className=cls;return a;};
 const h=make('h2'),intro=make('p'),langLabel=make('label'),select=make('select'),header=make('div','sp-head');
 const surface=make('div','sp-surface'),topActions=make('div','sp-top-actions'),topPlan=make('a','sp-plans'),toggle=make('button','sp-toggle');
 surface.id='studio-demo-body';toggle.type='button';toggle.setAttribute('aria-controls',surface.id);toggle.setAttribute('aria-expanded','true');
 const video=make('video'),tabs=make('nav','sp-chapters'),card=make('section','sp-card'),title=make('h3'),p=make('p'),controls=make('div','sp-controls');
 const repeat=make('button'),next=make('button'),plans=make('a','sp-plans'), counter=make('p','sp-counter');
 const requestedLang=kind==='label'?String(new URLSearchParams(location.search).get('lang')||document.documentElement.lang||'en').toLowerCase().split(/[-_]/)[0]:'en';
 let chapter=0,lang=Object.hasOwn(catalog,requestedLang)?requestedLang:'en', boundary=false,cues=null,seekPending=null;
 let directSource='', fullSource=null, fullPending=null, seekSeq=0;
 const dictionary=()=>catalog[lang];
 const selected=()=>previewOnly&&chapter===3
   ? [previewEnd[lang], previewStatus[lang]]
   : dictionary()[kind][chapter];
 const finishPick=(at,play)=>{
   seekPending=at;
   if(video.readyState>=1){try{video.currentTime=at;seekPending=null;}catch{}}
   if(play&&!surface.hidden)void video.play().catch(()=>{});
   else video.pause();
 };
 const useFull=()=>{if(fullSource&&video.src!==fullSource){video.src=fullSource;changeCues();}};
 const pick=(k,play)=>{
   chapter=k;boundary=false;const at=starts[k],seq=++seekSeq;
   show();
   if(!play){finishPick(at,false);return;}
   if(fullSource||at===0||video.seekable.length&&video.seekable.end(video.seekable.length-1)>=at){
    useFull();finishPick(at,true);return;
   }
   video.pause();
   fullPending??=fetch(directSource,{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Video unavailable');return r.blob();}).then(blob=>{fullSource=URL.createObjectURL(blob);});
   void fullPending.then(()=>{if(seq===seekSeq){useFull();finishPick(at,true);}},()=>{
    fullPending=null;if(seq===seekSeq)finishPick(at,true);
   });
 };
 const changeCues=()=>{
   if(!video.addTextTrack||typeof window.VTTCue!=='function')return;
   if(cues){for(const cue of Array.from(cues.cues||[]))cues.removeCue(cue);}
   else cues=video.addTextTrack('captions','Studio demo');
   for(let i=0;i<starts.length;i++)cues.addCue(new VTTCue(starts[i],starts[i+1]??end,(previewOnly&&i===3?previewStatus[lang]:dictionary()[kind][i][0])));
   cues.mode='showing';
 };
 const show=()=>{
   const q=dictionary(), pair=selected(), ui=q.ui;
   root.dir=lang==='ar'?'rtl':'ltr';root.lang=lang;
   h.textContent=ui[0];intro.textContent=previewOnly?previewStatus[lang]+' '+ui[1]:ui[1];langLabel.firstChild.textContent=ui[2]+' ';
   repeat.textContent=ui[3];next.textContent=ui[4];plans.textContent=topPlan.textContent=ui[5];tabs.setAttribute('aria-label',ui[6]);
   toggle.textContent=surface.hidden?ui[8]:'×';toggle.setAttribute('aria-label',surface.hidden?ui[8]:ui[7]);toggle.title=surface.hidden?ui[8]:ui[7];
   counter.textContent=String(chapter+1).padStart(2,'0')+' / '+String(starts.length).padStart(2,'0');
   title.textContent=pair[0];p.textContent=pair[1];video.setAttribute('aria-label',ui[0]+' · '+(kind==='label'?'LABEL':'Stems & Master'));
   next.hidden=chapter===starts.length-1;plans.hidden=previewOnly||chapter!==starts.length-1;
   buttons.forEach((b,i)=>{b.textContent=(i+1)+'. '+(previewOnly&&i===3?previewEnd[lang]:q[kind][i][0]);b.setAttribute('aria-current',i===chapter?'step':'false');});
 };
 const buttons=starts.map((_,i)=>{const b=make('button');b.type='button';b.onclick=()=>pick(i,true);tabs.append(b);return b;});
 h.id='studio-preview-title';root.setAttribute('aria-labelledby',h.id);
 video.controls=true;video.preload='none';video.playsInline=true;video.muted=true;directSource='/assets/studio-previews/'+(kind==='label'?'label-demo':'mesa-de-stems-demo')+'.mp4';video.src=directSource;
 video.poster='/assets/studio-previews/'+(kind==='label'?'label-poster':'mesa-poster')+'.webp';
 for(const [code,name] of Object.entries({en:'English',pt:'Português',es:'Español',fr:'Français',de:'Deutsch',ja:'日本語',zh:'中文',ar:'العربية',ru:'Русский',uk:'Українська'})){
   const a=make('option');a.value=code;a.textContent=name;a.lang=code;select.append(a);
 }
 select.value=lang;select.onchange=()=>{lang=select.value;show();changeCues();};
 langLabel.append(document.createTextNode('Language '),select);if(!previewOnly)topActions.append(topPlan);topActions.append(toggle);header.append(h,topActions);
 repeat.type=next.type='button';repeat.onclick=()=>pick(chapter,true);next.onclick=()=>pick(Math.min(chapter+1,starts.length-1),true);
 plans.href=topPlan.href=root.dataset.plans||'/conta/?tipo=professional&plan=PRO_BUSINESS&period=monthly#registration-panel';
 toggle.onclick=()=>{surface.hidden=!surface.hidden;if(surface.hidden){seekSeq++;video.pause();}toggle.setAttribute('aria-expanded',String(!surface.hidden));show();};
 controls.append(repeat,next);if(!previewOnly)controls.append(plans);card.append(counter,title,p,controls);surface.append(langLabel,intro,video,tabs,card);root.append(header,surface);
 video.addEventListener('loadedmetadata',()=>{if(seekPending!==null){video.currentTime=seekPending;seekPending=null;}});
 video.addEventListener('timeupdate',()=>{
  const stop=starts[chapter+1]??end;
  if(boundary||video.paused||video.currentTime+0.12<stop)return;
  video.pause();boundary=true;
 });
 video.addEventListener('play',()=>{
  if(boundary){if(chapter===starts.length-1)pick(chapter,true);else pick(chapter+1,true);}
 });
 video.addEventListener('seeked',()=>{
  if(boundary)return;
  const found=starts.reduce((i,at,j)=>video.currentTime>=at-0.03?j:i,0);
  if(found!==chapter){chapter=found;show();}
 });
 window.addEventListener('pagehide',e=>{if(!e.persisted&&fullSource)URL.revokeObjectURL(fullSource);});
 show();changeCues();
})();
