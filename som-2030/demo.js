'use strict';
const data={
 en:['Language','LISTENING DEMO','Piano and voices by BANDA 6 LATINOS. Hear how the voices come into focus while the piano keeps its space and the music keeps its dynamic range.','Compare the two versions','Original','Same 18 seconds, with playback levels matched for a fair comparison. This public demo does not upload, process or export files.','Stems & Master Desk','The audio could not be loaded. Try again.'],
 pt:['Idioma','DEMONSTRAÇÃO','Piano e vozes de BANDA 6 LATINOS. Ouve como as vozes ganham definição sem retirar espaço ao piano nem perder a dinâmica da música.','Compara as duas versões','Original','Os mesmos 18 segundos, ao mesmo volume. Esta demonstração pública não carrega, processa nem exporta ficheiros.','Mesa de Stems & Master','Não foi possível carregar o áudio. Tenta novamente.'],
 es:['Idioma','DEMOSTRACIÓN','Piano y voces de BANDA 6 LATINOS. Escucha cómo ganan definición las voces sin quitar espacio al piano ni perder la dinámica de la música.','Compara las dos versiones','Original','Los mismos 18 segundos, al mismo volumen. Esta demostración pública no sube, procesa ni exporta archivos.','Mesa de Stems y Máster','No se pudo cargar el audio. Inténtalo de nuevo.'],
 fr:['Langue','DÉMONSTRATION','Piano et voix de BANDA 6 LATINOS. Les voix gagnent en définition sans prendre la place du piano ni réduire la dynamique.','Comparez les deux versions','Original','Les mêmes 18 secondes, au même volume. Cette démonstration publique ne permet ni import, ni traitement, ni export.','Console Stems et Master','Impossible de charger l’audio. Réessayez.'],
 de:['Sprache','HÖRDEMO','Klavier und Stimmen von BANDA 6 LATINOS. Die Stimmen treten klarer hervor, ohne den Raum des Klaviers oder die Dynamik der Musik zu verlieren.','Beide Fassungen vergleichen','Original','Dieselben 18 Sekunden bei angeglichener Lautstärke. Diese öffentliche Demo lädt, verarbeitet und exportiert keine eigenen Dateien.','Stems- und Master-Pult','Audio konnte nicht geladen werden. Bitte erneut versuchen.'],
 ja:['言語','試聴デモ','BANDA 6 LATINOSのピアノと歌声。ピアノの響きと曲の強弱を保ちながら、声の輪郭がより明瞭になります。','2つのバージョンを比較','オリジナル','同じ18秒間を音量をそろえて比較できます。この公開デモでファイルのアップロード、処理、書き出しはできません。','ステム＆マスター・デスク','音声を読み込めませんでした。もう一度お試しください。'],
 zh:['语言','试听演示','BANDA 6 LATINOS 的钢琴与人声。人声更清晰，同时保留钢琴的空间感和音乐的动态。','比较两个版本','原版','同一段 18 秒音频，播放音量已匹配。公开演示不支持上传、处理或导出文件。','分轨与母带工作台','无法加载音频，请重试。'],
 ar:['اللغة','عرض للاستماع','بيانو وأصوات من BANDA 6 LATINOS. استمع إلى وضوح الأصوات مع الحفاظ على مساحة البيانو وديناميكية الموسيقى.','قارن النسختين','الأصلية','المقطع نفسه لمدة 18 ثانية وبمستوى صوت متقارب. لا يتيح العرض العام رفع الملفات أو معالجتها أو تصديرها.','منصة المسارات والماستر','تعذّر تحميل الصوت. حاول مرة أخرى.'],
 ru:['Язык','ДЕМОНСТРАЦИЯ','Фортепиано и голоса BANDA 6 LATINOS. Голоса звучат отчётливее, а пространство фортепиано и динамика сохраняются.','Сравните две версии','Оригинал','Те же 18 секунд при одинаковой громкости. Публичная демонстрация не загружает, не обрабатывает и не экспортирует файлы.','Пульт дорожек и мастеринга','Не удалось загрузить звук. Попробуйте ещё раз.'],
 uk:['Мова','ДЕМОНСТРАЦІЯ','Фортепіано й голоси BANDA 6 LATINOS. Голоси звучать виразніше, а простір фортепіано й динаміка музики зберігаються.','Порівняйте дві версії','Оригінал','Ті самі 18 секунд за однакової гучності. Публічна демонстрація не завантажує, не обробляє та не експортує файли.','Пульт доріжок і мастерингу','Не вдалося завантажити звук. Спробуйте ще раз.']
};
const labels=['language','preview','intro','compare','original','note','desk'];
const clip=document.querySelector('#clip'), status=document.querySelector('#status'), select=document.querySelector('#lang');
let language='en', stamp=0, pending=null;
function translate(key){
 language=Object.hasOwn(data,key)?key:'en';select.value=language;
 document.documentElement.lang=language; document.documentElement.dir=language==='ar'?'rtl':'ltr';
 labels.forEach((v,i)=>{document.querySelector('[data-i="'+v+'"]').textContent=data[language][i]});
 if(status.textContent) status.textContent=data[language][7];
}
translate(new URL(location.href).searchParams.get('lang'));
select.addEventListener('change',()=>{translate(select.value);const url=new URL(location.href);url.searchParams.set('lang',language);history.replaceState(null,'',url);});
clip.addEventListener('error',()=>{status.textContent=data[language][7];pending=null;});
document.querySelector('.switch').addEventListener('change',e=>{
 const selected=e.target.value;if(!['original','som-2030'].includes(selected))return;
 const mark=++stamp, time=pending?.time??clip.currentTime, resume=pending?.resume??!clip.paused;
 pending={time,resume};status.textContent='';
 clip.pause();clip.src='./'+selected+'.mp3';
 clip.addEventListener('loadedmetadata',()=>{
  if(mark!==stamp)return;pending=null;
  clip.currentTime=Math.min(time,Math.max(0,clip.duration-.08));
  if(resume)clip.play().catch(()=>{});
 },{once:true});
 if(resume)clip.play().catch(()=>{});
 else if(time>0)clip.load();
});
