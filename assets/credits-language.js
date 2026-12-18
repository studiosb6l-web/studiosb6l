(() => {
  const copy = {
    pt:['Letras e Créditos','Idioma','Em construção','Aguarde.','Estamos a preparar o arquivo oficial de letras, créditos e identificadores das nossas obras musicais. Obrigado pela compreensão.','Voltar a ouvir música','Arquivo de obras musicais'],
    en:['Lyrics and Credits','Language','Under construction','Please check back soon.','We are preparing the official archive of lyrics, credits and identifiers for our musical works. Thank you for your understanding.','Back to the music','Archive of musical works'],
    es:['Letras y créditos','Idioma','En construcción','Vuelve pronto.','Estamos preparando el archivo oficial de letras, créditos e identificadores de nuestras obras musicales. Gracias por tu comprensión.','Volver a escuchar música','Archivo de obras musicales'],
    fr:['Paroles et crédits','Langue','En construction','Revenez bientôt.','Nous préparons les archives officielles des paroles, crédits et identifiants de nos œuvres musicales. Merci de votre compréhension.','Revenir à la musique','Archives des œuvres musicales'],
    de:['Songtexte und Credits','Sprache','Im Aufbau','Schauen Sie bald wieder vorbei.','Wir bereiten das offizielle Archiv mit Liedtexten, Mitwirkenden und Kennnummern unserer musikalischen Werke vor. Vielen Dank für Ihr Verständnis.','Zurück zur Musik','Archiv musikalischer Werke'],
    ja:['歌詞とクレジット','言語','準備中','もうしばらくお待ちください。','楽曲の歌詞、クレジット、識別子を掲載する公式アーカイブを準備しています。ご理解ありがとうございます。','楽曲一覧へ戻る','楽曲アーカイブ'],
    zh:['歌词与制作人员名单','语言','建设中','敬请期待。','我们正在筹备音乐作品的官方档案，收录歌词、制作人员名单和作品标识符。感谢您的理解。','返回音乐目录','音乐作品档案'],
    ar:['الكلمات والاعتمادات','اللغة','قيد الإنشاء','يرجى العودة قريبًا.','نعمل على إعداد الأرشيف الرسمي لكلمات أعمالنا الموسيقية واعتماداتها ومعرّفاتها. شكرًا لتفهّمكم.','العودة للاستماع إلى الموسيقى','أرشيف الأعمال الموسيقية'],
    ru:['Тексты и авторство','Язык','В разработке','Загляните позже.','Мы готовим официальный архив текстов, сведений об авторах и участниках и идентификаторов наших музыкальных произведений. Спасибо за понимание.','Вернуться к музыке','Архив музыкальных произведений'],
    uk:['Тексти й авторство','Мова','У розробці','Завітайте згодом.','Ми готуємо офіційний архів текстів, відомостей про авторів і учасників та ідентифікаторів наших музичних творів. Дякуємо за розуміння.','Повернутися до музики','Архів музичних творів']
  };
  const picker = document.getElementById('lang');
  const url = new URL(location.href);
  let saved;
  try { saved = localStorage.getItem('b6l-language-manual'); } catch {}
  const requested = url.searchParams.get('lang');
  picker.value = Object.hasOwn(copy, requested) ? requested : Object.hasOwn(copy, saved) ? saved : 'pt';
  function render(event) {
    const lang = picker.value;
    const [title, label, heading, wait, body, back, footer] = copy[lang];
    document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    picker.setAttribute('aria-label', label);
    document.title = title + ' | STUDIOSB6L';
    for (const [key, value] of Object.entries({heading, wait, body, back, footer: '© STUDIOSB6L · ' + footer})) {
      document.querySelector('[data-credits-copy="' + key + '"]').textContent = value;
    }
    document.querySelector('[data-credits-copy="back"]').href = '/?lang=' + lang + '#catalogue';
    if (event?.isTrusted) {
      try {
        localStorage.setItem('b6l-language-manual', lang);
        localStorage.setItem('b6l-language', lang);
        localStorage.setItem('b6l-lang', lang);
      } catch {}
      url.searchParams.set('lang', lang);
      history.replaceState(null, '', url);
    }
  }
  picker.addEventListener('change', render);
  render();
})();
