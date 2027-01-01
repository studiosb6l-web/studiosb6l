import {sourceLevels} from './label-followup.mjs';
import {creditRoles,recordingCredits,creditText,embedWavCredits,normaliseIsrc} from './label-credits.mjs';
import {kWeighting,momentaryLufs,spectrumBands,stereoSpectrumMax} from './label-meter-dsp.mjs';
import {createB6LSeal,downloadB6LSeal,inspectSealSource} from './b6l-seal.mjs';
const pt = new Map([["Records · Recording Studio","Records · Estúdio de Gravação"],["Label Studios B6L | Music for Film, Theatre and Stage","Label Studios B6L | Música para cinema, teatro e palco"],["Original music by BANDA 6 LATINOS for film and stage, with a recording studio console for vocals, instruments and video.","Música original da BANDA 6 LATINOS para cinema e palco, com uma consola de estúdio para voz, instrumentos e vídeo."],["STUDIOS B6L Label","Label Studios B6L"],["Navigation","Navegação"],["Home","Página principal"],["Control room","Sala de controlo"],["Vocals, instruments and video · No signal","Voz, instrumentos e vídeo · Sem sinal"],["Create an account","Criar conta"],["View plans","Ver planos"],["Equipment and connections","Equipamento e ligações"],["Recording and export: PRO Business.","Gravação e exportação: PRO Business."],["Explore the console and enlarge any graph.","Explora a consola e amplia qualquer gráfico."],["Move around the console","Navegar pela consola"],["Pan left","Deslocar para a esquerda"],["Pan right","Deslocar para a direita"],["Zoom out","Afastar"],["Zoom in","Aproximar"],["Fit to screen","Ajustar ao ecrã"],["On a phone, swipe sideways across the console. Use + and − to zoom, or tap ⤢ to enlarge a graph.","No telemóvel, desliza a consola para os lados. Usa + e − para ajustar o zoom ou toca em ⤢ para ampliar um gráfico."],["Studio console, scrollable","Consola do Estúdio, deslocável"],["Transport controls","Transporte"],["▶ Play","▶ Reproduzir"],["■ Stop","■ Parar"],["● Start recording","● Iniciar gravação"],["Time signature","Compasso"],["Beats in the bar","Tempos do compasso"],["Metronome","Metrónomo"],["3 · 2 · 1 · Now","3 · 2 · 1 · Agora"],["11 studio meters","11 medidores do Estúdio"],["Spectrum","Espectro"],["Enlarge spectrum","Ampliar Espectro"],["Stereo field","Campo estéreo"],["Enlarge stereo field","Ampliar Campo estéreo"],["L/R level","Nível L/R"],["Enlarge L/R level","Ampliar Nível L/R"],["Sample peak","Pico de amostra"],["Enlarge sample peak","Ampliar pico de amostra"],["Output waveform","Forma de onda da saída"],["Time","Tempo"],["Enlarge output waveform","Ampliar forma de onda da saída"],["Momentary loudness","Intensidade momentânea"],["Enlarge momentary loudness","Ampliar intensidade momentânea"],["Recent RMS","RMS recente"],["Enlarge recent RMS","Ampliar RMS recente"],["Correlation","Correlação"],["−1 to +1","−1 a +1"],["Enlarge correlation","Ampliar Correlação"],["Headroom","Margem"],["Enlarge headroom","Ampliar Margem"],["Sample clipping indicator","Indicador de saturação por amostra"],["Peaks","Picos"],["Enlarge sample clipping indicator","Ampliar indicador de saturação por amostra"],["Balance","Balanço"],["Enlarge balance","Ampliar Balanço"],["Timeline","Linha do tempo"],["01 · Voice / choir","01 · Voz / coro"],["Vocal input · No signal","Entrada de voz · Sem sinal"],["02 · Instrumental","02 · Instrumental"],["Instrument input · No signal","Entrada de instrumento · Sem sinal"],["03 · Final mix","03 · Mistura final"],["Stereo output · No signal","Saída estéreo · Sem sinal"],["Camera preview","Pré-visualização da câmara"],["VIDEO","VÍDEO"],["Optional camera","Câmara opcional"],["Camera off","Câmara desligada"],["Left and right vertical meters with no signal","Medidores verticais esquerdo e direito sem sinal"],["Recording analysis","Análise da gravação"],["Analyze","Analisar"],["No recording to analyze. Observations about the vocals and instruments appear here, with a timestamp for each alert.","Sem gravação para analisar. Aqui aparecem as observações da voz e do instrumental, com o momento de cada alerta."],["Tuner","Afinador"],["Key","Tonalidade"],["Inputs and equipment","Entradas e equipamento"],["Microphone / interface","Microfone / interface"],["No input selected","Nenhuma entrada selecionada"],["Camera","Câmara"],["Off","Desligada"],["Mode","Modo"],["Record by track","Gravar por pistas"],["Record everyone together","Gravar todos juntos"],["Mixing console","Mesa de mistura"],["Vocals","Voz"],["Vocal gain","Ganho de Voz"],["Choir","Coro"],["Choir gain","Ganho de Coro"],["Instrument L gain","Ganho de Inst. L"],["Instrument R gain","Ganho de Inst. R"],["Mix","Mistura"],["Mix gain","Ganho de Mistura"],["Recording ISRC","ISRC da gravação"],["(optional)","(opcional)"],["Download without ISRC","Descarregar sem ISRC"],["I already have an ISRC","Já tenho ISRC"],["My ISRC","O meu ISRC"],["12 characters","12 caracteres"],["Request an ISRC from STUDIOSB6L","Pedir ISRC à STUDIOSB6L"],["Export recording","Exportar gravação"],["Download WAV","Descarregar WAV"],["Download video with sound","Descarregar vídeo com som"],["Graph","Gráfico"],["Close","Fechar"],["No signal","Sem sinal"],["Label catalogue","Catálogo da Label"],["Original BANDA 6 LATINOS works for film, theatre and stage. Explore the STUDIOSB6L catalogue and look inside the recordings with Raio-X.","Obras originais da BANDA 6 LATINOS para cinema, teatro e palco. Explora o catálogo da STUDIOSB6L e ouve as gravações por dentro, no Raio-X."],["View the recording studio","Ver o Estúdio de Gravação"],["Explore the music catalogue","Explorar o catálogo musical"],["Listen in Raio-X","Ouvir no Raio-X"],["Pause the moving lights","Pausar movimento das luzes"],["The studio in motion","O estúdio em movimento"],["Muted video of spotlights illuminating the piano","Vídeo sem som dos projetores a iluminar o piano"],["Open the video directly","Abrir o vídeo diretamente"],["How to capture better sound","Como captar melhor o som"],["You don't need a full studio to get started. Choose an input for what you want to record:","Não precisas de começar com um estúdio completo. Escolhe a entrada de acordo com o que vais gravar:"],["Voice or acoustic instrument:","Voz ou instrumento acústico:"],["connect a USB microphone to the computer. For an XLR microphone, use an audio interface. For vocals, a pop filter and a room with little reverberation help you capture cleaner sound.","liga um microfone USB ao computador. Para um microfone XLR, usa uma interface de áudio. Na voz, um filtro antissopro e uma sala com pouca reverberação ajudam a captar um som mais limpo."],["Electric guitar or bass:","Guitarra ou baixo elétrico:"],["connect to the","liga à entrada"],["input on your interface if the instrument has an output jack. To capture the amplifier's sound, use a microphone.","da interface, se o instrumento tiver saída própria. Para captar o som do amplificador, usa um microfone."],["Keyboard or digital piano:","Teclado ou piano digital:"],["connect the audio output to a line input on your interface. Use the left and right outputs to record in stereo. USB MIDI alone doesn't carry the sound of the keyboard.","liga a saída de áudio à entrada de linha da interface. Usa as duas saídas, esquerda e direita, se quiseres gravar em estéreo. USB-MIDI, por si só, não transporta o som do teclado."],["Band, choir or orchestra:","Banda, coro ou orquestra:"],["connect the mixing desk's stereo output to two line inputs on your interface to capture the ensemble as a single mix. Simultaneous recording to separate tracks requires a compatible multichannel interface.","liga a saída estéreo da mesa de som a duas entradas de linha da interface para captar o conjunto numa só mistura. A gravação simultânea em pistas separadas depende de uma interface multicanal e de compatibilidade confirmada."],["Camera and headphones:","Câmara e auscultadores:"],["connect a webcam to your computer via USB, or use the built-in camera. Plug your headphones into your computer or interface. A USB MIDI connection isn't a substitute for an audio input.","liga a webcam ao computador por USB, ou usa a integrada. Liga os auscultadores ao computador ou à interface. Uma ligação USB-MIDI não substitui uma entrada de áudio."],["Monitor with closed-back headphones. Play or sing the loudest section and set the gain so that peaks sit near −12 dBFS and never reach the red. To record vocals and an instrument on separate tracks at the same time, you need two independently recognized inputs.","Ouve com auscultadores fechados. Toca ou canta a parte mais forte e ajusta o ganho para o pico ficar perto de −12 dBFS, sem chegar ao vermelho. Para gravar voz e instrumento em pistas separadas ao mesmo tempo, precisas de duas entradas que o programa reconheça separadamente."],["Microphone and audio interface compatibility depends on your browser and connected devices.","A compatibilidade do microfone e da interface depende do navegador e dos dispositivos ligados."]]);
const translateNode = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
for(let n=translateNode.nextNode();n;n=translateNode.nextNode()) {
 const k=n.nodeValue.trim();
 if(pt.has(k)) n.nodeValue=n.nodeValue.replace(k,pt.get(k));
}
for(const el of document.querySelectorAll('[aria-label],[title],[placeholder]')) {
 for(const attr of ['aria-label','title','placeholder']) { const text=el.getAttribute(attr); if(pt.has(text)) el.setAttribute(attr,pt.get(text)); }
}

const el=id=>document.getElementById(id);
const panel=document.querySelector('.control-room');
const scroller=panel.querySelector('.ctrl-scroll');
const board=panel.querySelector('.ctrl-board');
const dialog=panel.querySelector('.ctrl-dialog');
const status=el('label-status');
const player=el('label-playback');
const preview=el('label-preview');
const cameraOff=el('label-camera-off');
const mic=el('label-mic'),deviceNote=el('label-device-note');
const camera=el('label-camera');
const play=el('label-play');
const saveWav=el('label-wav');
const saveBoth=el('label-both'),bothUnavailable=el('label-both-unavailable');
const inputRole=el('label-input-role');
const cameraExpand=el('label-camera-expand'),cameraDialog=el('label-camera-dialog'),cameraLarge=el('label-camera-large');
const sourceMeters=Object.fromEntries(['voice','instrument','mix'].map(key=>[key,{meter:el('label-level-'+key),text:el('label-source-'+key)}]));
let cameraReviewUrl;
cameraExpand.onclick=()=>{
 const live=active?.stream?.getVideoTracks().some(track=>track.readyState==='live');
 if(live){cameraLarge.controls=false;cameraLarge.muted=true;cameraLarge.srcObject=active.stream;}
 else if(take?.video){cameraLarge.controls=true;cameraLarge.muted=false;cameraReviewUrl=URL.createObjectURL(take.video);cameraLarge.src=cameraReviewUrl;}
 else return;
 cameraDialog.showModal();if(live)void cameraLarge.play().catch(()=>{});
};
el('label-camera-close').onclick=()=>cameraDialog.close();
cameraDialog.addEventListener('close',()=>{cameraLarge.pause();cameraLarge.srcObject=null;cameraLarge.removeAttribute('src');cameraLarge.load();if(cameraReviewUrl)URL.revokeObjectURL(cameraReviewUrl);cameraReviewUrl=null;});
const saveLinks={wav:el('label-wav-link'),video:el('label-video-link')};
const mix=Object.fromEntries(['l','r','out'].map(k=>[k,el('label-mix-'+k)]));
const recordTop=el('label-start-top'),stopTop=el('label-stop-top');
const inputSignal=el('label-input-signal'),liveLevel=el('label-live-level'),testInput=el('label-test-input');
const creditsRoot=el('label-credits'),creditRows=el('label-credit-rows'),addCredit=el('label-credit-add'),saveCredits=el('label-credit-export');
const exportDialog=el('label-export-dialog'),openExport=el('label-open-export'),exportStatus=el('label-export-status');
const isrcOptions=el('label-isrc-options'),isrcInput=el('label-isrc-code');
const continueDownload=el('label-download-continue');
const formatLanguage=(navigator.languages?.[0]||navigator.language||'en').split('-')[0].toLowerCase();
const formatMessages={
 pt:['Formato da descarga','Só áudio (WAV)','Áudio (WAV) e vídeo','Esta gravação não tem vídeo. Só podes descarregar o áudio.','Guardar ficheiro de vídeo','Guardar ficheiro WAV','Foram pedidas duas descargas: WAV e vídeo. Se o navegador bloquear uma, usa o botão «Guardar» do ficheiro em falta abaixo.'],
 es:['Formato de descarga','Solo audio (WAV)','Audio (WAV) y vídeo','Esta grabación no tiene vídeo. Solo puedes descargar el audio.','Guardar archivo de vídeo','Guardar archivo WAV','Se han solicitado dos descargas: WAV y vídeo. Si el navegador bloquea una, guarda el archivo que falte con el enlace de abajo.'],
 en:['Download format','Audio only (WAV)','Audio (WAV) and video','This recording has no video. You can only download the audio.','Save video file','Save WAV file','Two downloads requested: WAV and video. If your browser blocks one, use the save link below for the missing file.'],
};
const formatLocale=['pt','es'].includes(formatLanguage)?formatLanguage:'en';
const formatText=formatMessages[formatLocale];
el('label-export-formats').lang=formatLocale;
['label-export-format-heading','label-wav-text','label-both-text','label-both-unavailable','label-video-link','label-wav-link']
 .forEach((id,index)=>{el(id).lang=formatLocale;el(id).textContent=formatText[index];});
el('label-export-formats').addEventListener('change',()=>{if(!saveBoth.checked)clearDownload('video');});
function chosenIsrc(){
 const raw=isrcOptions.querySelector('input:checked')?.value==='own'?isrcInput.value.trim():'';
 const result=normaliseIsrc(raw);
 if(raw&&!result){isrcInput.focus();throw new Error('Revê o ISRC ou escolhe «Descarregar sem ISRC».');}
 return result;
}
const showIsrc=()=>{
 const own=isrcOptions.querySelector('input:checked')?.value==='own';
 el('label-isrc-field').hidden=!own;
 isrcInput.disabled=!own;clearDownload('wav');clearDownload('video');exportStatus.textContent='';
};
isrcOptions.addEventListener('change',showIsrc);
isrcInput.addEventListener('input',()=>{clearDownload('wav');clearDownload('video');exportStatus.textContent='';});
openExport.onclick=()=>{const stamp=el('label-recorded-at');stamp.dateTime=take.recordedAt;stamp.textContent=new Date(take.recordedAt).toLocaleString('pt-PT',{dateStyle:'short',timeStyle:'long'});exportStatus.textContent=take.captureWarning||'';if(!exportDialog.open){saveWav.checked=true;clearDownload('video');exportDialog.showModal();continueDownload.focus();}};
el('label-back').onclick=()=>exportDialog.close();
exportDialog.addEventListener('close',()=>openExport.focus());
function readCredits(){
 return recordingCredits({
  recordedAt:take?.recordedAt,title:el('label-credit-title').value,artist:el('label-credit-artist').value,
  location:el('label-credit-location').value,notes:el('label-credit-notes').value,isrc:chosenIsrc(),
  entries:[...creditRows.children].map(row=>Object.fromEntries(
   [...row.querySelectorAll('[data-credit]')].map(field=>[field.dataset.credit,field.value])))
 });
}
function clearDownload(kind){
 const link=saveLinks[kind],url=link.getAttribute('href');
 if(url)URL.revokeObjectURL(url);
 link.removeAttribute('href');link.hidden=true;
}
creditsRoot.addEventListener('input',()=>{clearDownload('wav');clearDownload('video');});
addCredit.onclick=()=>{
 if(creditRows.childElementCount>=24)return;
 const row=document.createElement('fieldset');
 const legend=document.createElement('legend');legend.textContent='Crédito';row.append(legend);
 function field(tag,key,title){
  const label=document.createElement('label'),input=document.createElement(tag);
  label.textContent=title;input.setAttribute('aria-label',title);input.dataset.credit=key;label.append(input);row.append(label);
  if(tag==='input'){input.maxLength=120;input.autocomplete='off';}
  return input;
 }
 const name=field('input','name','Nome');
 const role=field('select','role','Função');
 role.add(new Option('Sem função indicada',''));
 for(const [key,title] of creditRoles)role.add(new Option(title,key));
 field('input','instrument','Instrumento / detalhe');
 const remove=document.createElement('button');remove.type='button';remove.textContent='Remover crédito';
 remove.onclick=()=>{row.remove();addCredit.disabled=false;clearDownload('wav');clearDownload('video');addCredit.focus();};row.append(remove);
 creditRows.append(row);addCredit.disabled=creditRows.childElementCount>=24;name.focus();
};
const AudioCtx=globalThis.AudioContext||globalThis.webkitAudioContext;
const windPreview=el('label-wind-preview');
let windGraph=null,windEnabled=false,windPending=false;
function setWindPreview(enabled){
 windEnabled=enabled;
 windPreview.setAttribute('aria-pressed',String(enabled));
 windPreview.textContent='Reduzir ruído exterior na escuta: '+(enabled?'ligado':'desligado');
 if(!windGraph)return;
 const {context,dry,filtered}=windGraph;
 dry.gain.setTargetAtTime(enabled?0:1,context.currentTime,.015);
 filtered.gain.setTargetAtTime(enabled?1:0,context.currentTime,.015);
}
windPreview.onclick=async()=>{
 if(!take||active||busy||windPending||!AudioCtx?.prototype?.createMediaElementSource)return;
 const previous=take;
 let stagedContext;
 windPending=true;display();
 try{
  const context=windGraph?.context??(stagedContext=new AudioCtx());
  await context.resume();
  if(take!==previous||active||busy)return;
  if(!windGraph){
   const dry=context.createGain(),filtered=context.createGain();
   const lowCut=context.createBiquadFilter();
   lowCut.type='highpass';lowCut.frequency.value=85;lowCut.Q.value=Math.SQRT1_2;
   filtered.gain.value=0;
   dry.connect(context.destination);
   lowCut.connect(filtered).connect(context.destination);
   // Tap the local playback element only; neither recorder nor export is affected.
   const source=context.createMediaElementSource(player);
   source.connect(dry);source.connect(lowCut);
   windGraph={context,dry,filtered};
   stagedContext=null;
  }
  setWindPreview(!windEnabled);
 }catch{say('Não foi possível aplicar a redução de ruído à escuta neste navegador.');}
 finally{
  if(stagedContext)void stagedContext.close().catch(()=>{});
  windPending=false;display();
 }
};
player.addEventListener('play',()=>{
 if(windGraph?.context.state==='suspended')void windGraph.context.resume().catch(()=>{});
});
const formats={
 audio:['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'],
 video:['video/webm;codecs=vp8,opus','video/mp4','video/webm'],
};
const supported=(kind)=>formats[kind].find(type=>globalThis.MediaRecorder?.isTypeSupported?.(type));
const ownerSomHost=el('label-som2030-owner'),handoff=el('label-som2030-handoff'),openMesa=el('label-open-mesa'),mesaReady=el('label-mesa-ready');
let somOwner=false,somEnabled=false,somMesa=false,somPanel=null,somLoading=null,somTake=null;
player.addEventListener('play',()=>somPanel?.pause?.());
let remaining=null,busy=false,active=null,take=null,playerUrl,zoom=1,manual=false,opener,expanded,expandedKind;
let trialMode=null;
const available=()=>trialMode?remaining===1&&!take:somOwner||Number.isInteger(remaining)&&remaining>0;
let micState='off',micAuthorized=false;
const micMessage={
 off:'Microfone desligado',
 pending:'A aguardar acesso ao microfone…',
 denied:'Microfone não autorizado. Permite o acesso nas definições deste site no navegador.',
 missing:'Microfone não encontrado. Confirma a ligação ou escolhe a entrada predefinida.',
 unavailable:'Não foi possível abrir o microfone. Confirma a ligação e se outra aplicação o está a usar.',
 disconnected:'Microfone desligado ou desconectado. Volta a ligá-lo antes de gravar.',
};
const say=message=>{status.textContent=message;if(exportDialog.open)exportStatus.textContent=message;};
function signal(on,kind='',level=0){
 const track=active?.stream?.getAudioTracks()[0];
 const live=track?.readyState==='live';
 liveLevel.value=live&&level>0?Math.max(0,1+db(level)/72):0;
 const name=live?(active.inputName||'Entrada predefinida do dispositivo'):'';
 const text=live?'Microfone ligado · '+name+' · '+(on?'Sinal detetado':'Sem sinal')+kind:
  track?'Microfone desligado ou desconectado.':micMessage[micState];
 if(inputSignal.textContent!==text)inputSignal.textContent=text;
 inputSignal.dataset.signal=live&&on?'on':'off';
}
function setMicState(state){micState=state;signal(false);}
function micFailure(error){
 setMicState(error?.name==='NotAllowedError'?'denied':
  error?.name==='NotFoundError'||error?.name==='OverconstrainedError'?'missing':
  error?.name==='NotReadableError'||error?.name==='AbortError'?'unavailable':'off');
}
function watchInput(s){
 const track=s.stream.getAudioTracks()[0];
 if(!track||track.readyState!=='live')throw new Error('O navegador não abriu uma entrada de áudio ativa.');
 micAuthorized=true;
 const selected=mic.selectedOptions[0];
 s.inputName=track.label||(selected?.value?selected.textContent:'Entrada predefinida do dispositivo');
 s.checkInput=()=>{
  if(active!==s||track.readyState==='live')return;
  setMicState('disconnected');
  void finish();
 };
 track.addEventListener('ended',s.checkInput,{once:true});
 setMicState('off'); // Live input text comes from the acquired track, never from a listed device.
}
function display(){
 testInput.disabled=busy||!available()||!!(active&&!active.monitorOnly);
 testInput.textContent=active?.monitorOnly?'Desligar microfone (teste)':'Ligar microfone (testar)';
 recordTop.disabled=busy||!!(active&&!active.monitorOnly)||!available();
 stopTop.disabled=!active||busy||active.monitorOnly;
 stopTop.textContent=active&&!active.monitorOnly&&active.started===undefined?'■ Cancelar contagem':'■ Parar gravação';
 mix.r.disabled=active?.inputChannels!==2;
 el('label-mix-r-db').textContent=mix.r.disabled?(active?'Mono · sem canal direito':'Só estéreo'):mix.r.value+' dB';
 play.disabled=!take?.audio||busy||!!active;
 windPreview.disabled=!take?.audio||busy||!!active||windPending||!AudioCtx?.prototype?.createMediaElementSource;
 camera.disabled=!!trialMode||busy||!!active;
 mic.disabled=inputRole.disabled=busy||!!active;
 camera.closest('.pilot-camera-choice').hidden=!!trialMode;
 cameraExpand.disabled=!take?.video&&!active?.stream?.getVideoTracks().length;
 saveWav.disabled=!take?.audio||busy||!!active;
 const hasVideo=!take?.trial&&!!take?.video?.size;
 bothUnavailable.hidden=hasVideo;
 saveBoth.disabled=!hasVideo||busy||!!active;
 openExport.disabled=continueDownload.disabled=!take?.audio||busy||!!active;
 saveCredits.disabled=!!trialMode||openExport.disabled;
 saveCredits.hidden=!!trialMode;
 if(!hasVideo)saveWav.checked=true;
 handoff.hidden=!somMesa;
 openMesa.disabled=!somMesa||!take?.audio||busy||!!active;
 ownerSomHost.hidden=!somEnabled||!somOwner||!take?.audio;
 if(!somOwner||!somEnabled){somPanel?.destroy();somPanel=null;somTake=null;}

}
async function allow(operation,{quotaOptional=false}={}){
 const options=operation?{method:'POST',headers:{'X-Studio-Operation':operation}}:{};
 const response=await fetch('./acesso',{...options,cache:'no-store',credentials:'same-origin'});
 const data=await response.json();
 if(response.ok&&data.ok===true){
  somOwner=data.unlimited===true;
  somEnabled=data.som2030===true;
  somMesa=data.som2030Mesa===true;
  trialMode=data.trial===true?data:null;
  remaining=Number.isInteger(data.remaining)?data.remaining:null;
 }
 else if(data.reason==='quota_exhausted')remaining=0;
 else if([401,403].includes(response.status)) {
  remaining=null;trialMode=null;somOwner=somEnabled=somMesa=false;
  mesaReady.hidden=true;mesaReady.removeAttribute('href');
  for(const kind of Object.keys(saveLinks))clearDownload(kind);
 }
 display();
 showQuota();
 if(!response.ok||data.ok!==true) {
  throw new Error(data.reason==='quota_exhausted'?'As 10 utilizações deste mês foram usadas.':
   response.status===503?'O estúdio está temporariamente indisponível. Tenta novamente.':'Acesso indisponível. Volta a entrar na tua conta.');
 }
 if(!operation&&!quotaOptional&&!available())throw new Error(trialMode?trialMessage(trialMode.trialState==='in_progress'?'trial_in_progress':'trial_used'):'As 10 utilizações deste mês foram usadas.');
 return data;
}
const trialMessage=(reason)=>({
 trial_used:'O teste gratuito já foi utilizado. Para voltar a gravar, é necessário PRO Business.',
 trial_in_progress:'Já há um teste em curso nesta conta. Fecha o outro teste ou aguarda e atualiza.',
 trial_lease_expired:'A reserva do teste expirou. Confirma a ligação e tenta de novo.',
}[reason]||'Não foi possível confirmar o teste gratuito. Confirma a ligação ou volta a entrar.');
function showQuota(){
 el('label-plan-note').hidden=!!trialMode;
 el('label-trial-note').hidden=!trialMode;
 const continuation=el('label-trial-next'),link=el('label-trial-next-link');
 continuation.hidden=trialMode?.trialState!=='used';
 if(!continuation.hidden){
  const visitor=trialMode.trialAccount==='visitor';
  el('label-trial-next-copy').textContent=visitor?
   'Para subscrever é necessária uma conta profissional. A conta VISITOR não muda automaticamente.':
   'Se quiseres continuar, abre a subscrição na tua conta profissional. Nada é contratado automaticamente.';
  link.href=visitor?'https://www.studiosb6l.com/conta/#registration-panel':'/conta/#subscription-billing-title';
  link.textContent=visitor?'Ver registo profissional':'Ver PRO Business na minha conta';
 }
 el('label-quota').textContent=trialMode?
  (trialMode.trialState==='used'?trialMessage('trial_used'):
   trialMode.trialState==='in_progress'?'Teste gratuito em curso nesta conta.':'Teste gratuito de áudio · 1 disponível'):
  somOwner?'Administrador · sem limite':remaining===null?'Acesso indisponível':remaining+' de 10 utilizações disponíveis';
}
async function trialRequest(action,operation){
 const response=await fetch('./acesso',{method:'POST',headers:{'X-Label-Trial-Action':action,'X-Studio-Operation':operation},
  cache:'no-store',credentials:'same-origin',signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(10_000):undefined});
 const data=await response.json();
 if(data.trial===true){trialMode=data;remaining=data.remaining;showQuota();}
 if(!response.ok||data.ok!==true||data.trial!==true){
  const error=new Error(trialMessage(data.reason));error.reason=data.reason;throw error;
 }
 return data;
}
async function confirmTrial(take){
 if(take.confirmed)return;
 try{await trialRequest('complete',take.operation);}
 catch(error){
  if(error.reason!=='trial_lease_expired')throw error;
  await trialRequest('reserve',take.operation);
  await trialRequest('complete',take.operation);
 }
 take.confirmed=true;
}
function clearTake(){
 setWindPreview(false);
 player.pause();
 if(playerUrl)URL.revokeObjectURL(playerUrl);
 playerUrl=null;
 player.removeAttribute('src');player.hidden=true;
 take=null;somTake=null;
 el('label-capture-format').textContent='';
 somPanel?.clear();
 mesaReady.hidden=true;mesaReady.removeAttribute('href');
 isrcInput.value='';isrcOptions.querySelector('[value=skip]').checked=true;showIsrc();
 for(const kind of Object.keys(saveLinks))clearDownload(kind);
}
function showTake(){
 playerUrl=URL.createObjectURL(take.audio);
 player.src=playerUrl;player.hidden=false;
}
function download(kind,blob,name){
 const link=saveLinks[kind];
 // Keep a direct, user-tappable link for Android browsers that ignore a
 // background click after the asynchronous reservation.
 if(link.hidden){
  link.href=URL.createObjectURL(blob);
  link.download=name;
  link.hidden=false;
 }
 link.click();
}

function updateMix(){
 for(const [k,input] of Object.entries(mix)){
  const dB=Number(input.value);
  const target=active?.mixNodes?.[k];
  if(target)target.gain.setTargetAtTime(dB<=-60?0:10**(dB/20),active.ctx.currentTime,.015);
  el('label-mix-'+k+'-db').textContent=input.disabled?(active?'Mono':'Só estéreo'):dB<=-60?'Mudo':(dB>0?'+':'')+dB+' dB';
 }
}
for(const input of Object.values(mix))input.oninput=updateMix;
camera.onchange=()=>{
 el('label-mode').textContent=camera.checked?'Marcado: grava vídeo e áudio na mesma toma.':'Desmarcado: grava só áudio (WAV).';
 cameraOff.querySelector('strong').textContent=camera.checked?'A câmara abre ao iniciar':'Câmara desligada';
};

function fit(){return Math.min(1,Math.max(.25,(scroller.clientWidth-1)/1160));}
function layout(value,center=false) {
 const x=(scroller.scrollLeft+scroller.clientWidth/2)/zoom;
 zoom=Math.max(.25,Math.min(1.75,value));
 board.style.setProperty('--console-zoom',String(zoom));
 el('ctrl-zoom').textContent=Math.round(zoom*100)+'%';
 scroller.scrollLeft=center?Math.max(0,x*zoom-scroller.clientWidth/2):0;
}
layout(Math.max(.76,fit()));
if(globalThis.ResizeObserver)new ResizeObserver(()=>{if(!manual)layout(Math.max(.76,fit()));}).observe(scroller);
panel.querySelectorAll('[data-pan]').forEach(x=>x.onclick=()=>scroller.scrollBy({left:Number(x.dataset.pan)*Math.max(140,scroller.clientWidth*.72)}));
panel.querySelectorAll('[data-zoom]').forEach(x=>x.onclick=()=>{
 manual=true;
 const mode=x.dataset.zoom;
 layout(mode==='fit'?fit():mode==='reset'?1:mode==='in'?zoom*1.18:zoom/1.18,mode==='in'||mode==='out');
});

const live=new Map([[0,'spectrum'],[1,'field'],[2,'peak'],[3,'level'],[4,'wave'],[5,'lufs'],[6,'dynamic'],[7,'corr'],[8,'headroom'],[9,'clip'],[10,'balance']]);
const canvases=new Map();
for(const [i,scope] of [...panel.querySelectorAll('.ctrl-scope')].entries()){
 const old=scope.querySelector('svg,canvas');
 old.hidden=true;old.setAttribute('hidden','');
 const button=scope.querySelector('.ctrl-expand');
 const kind=live.get(i);
 if(kind) {
  const visual=document.createElement('canvas');
  visual.className='pilot-meter';visual.setAttribute('role','img');
  visual.setAttribute('aria-label',scope.querySelector('b').textContent);
  old.replaceWith(visual);canvases.set(kind,visual);
 } else {
  old.hidden=false;old.removeAttribute('hidden');
  scope.querySelector('span').textContent='—';
 }
 button.onclick=()=>{
  if(!dialog.showModal)return;
  opener=button;
  el('ctrl-dialog-title').textContent=scope.querySelector('b').textContent;
  expandedKind=kind;
  expanded=(kind?canvases.get(kind):old).cloneNode(true);
  dialog.querySelector('div').replaceChildren(expanded);
  dialog.querySelector('p').textContent=kind?(active?'Sinal da entrada':'Sem sinal'):'Medição indisponível.';
  dialog.showModal();
  if(kind)paint(expanded,kind,active?.values);
 };
}
dialog.querySelector('button').onclick=()=>dialog.close();
dialog.onclose=()=>{expanded=null;expandedKind=null;opener?.focus();};
const colors={grid:'#35475e',signal:'#81dbbc',warm:'#edc987',hot:'#f86e70',base:'#080e1a'};
function paint(canvas,kind,values){
 const box=canvas.getBoundingClientRect();
 const w=Math.round(box.width),h=Math.round(box.height);
 if(!w||!h)return;
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 const c=canvas.getContext('2d');if(!c)return;
 c.fillStyle=colors.base;c.fillRect(0,0,w,h);
 c.strokeStyle=colors.grid;c.beginPath();
 for(let i=1;i<4;i++){c.moveTo(0,h*i/4);c.lineTo(w,h*i/4);}
 for(let i=1;i<6;i++){c.moveTo(w*i/6,0);c.lineTo(w*i/6,h);}
 c.stroke();
 if(!values)return;
 const {spectrum,peak,levels,maxPeak,over}=values;
 c.fillStyle=colors.warm;c.strokeStyle=colors.signal;
 if(kind==='wave'){
  const channels=values.mono?[values.left]:[values.left,values.right];
  channels.forEach((data,channel)=>{
   const height=h/channels.length,center=(channel+.5)*height;
   c.strokeStyle=channel?colors.warm:colors.signal;c.beginPath();
   for(let i=0;i<w;i++){
    const y=center-data[Math.floor(i*data.length/w)]*height*.43;
    if(i)c.lineTo(i,y);else c.moveTo(i,y);
   }
   c.stroke();
  });
  return;
 }
 if(kind==='spectrum'){
  const n=spectrum.length;
  for(let i=0;i<n;i++){
   const g=spectrum[i]/255;
   c.fillRect(i*w/n,h*(1-g),Math.max(1,w/n-1),h*g);
  }
  return;
 }
 if(kind==='field'){
  if(values.mono){c.fillStyle=colors.signal;c.fillText('Entrada mono',5,15);return;}
  c.beginPath();
  for(let i=0;i<values.left.length;i+=8){
   const l=values.left[i],r=values.right[i],x=w/2+(l-r)*w*.23,y=h/2-(l+r)*h*.23;
   c.moveTo(x,y);c.lineTo(x+1,y+1);
  }
  c.stroke();return;
 }
 if(kind==='corr'||kind==='balance'){
  const value=kind==='corr'?values.corr:values.balance;
  const x=w/2+(value??0)*(w*.46);
  c.fillStyle=colors.warm;c.fillRect(x-2,h*.33,4,h*.3);
  c.fillStyle=colors.signal;c.fillText(values.mono?'Mono':value===null?'Sem sinal':kind==='corr'?value.toFixed(2):Math.round(value*100)+'%',5,14);
  return;
 }
 if(kind==='lufs'){
  const reading=values.lufs;
  c.fillStyle=colors.warm;c.fillRect(2,h*.45,(w-4)*Math.max(0,Math.min(1,1+(reading??-70)/70)),h*.3);
  c.fillStyle=colors.signal;c.fillText(reading===null?'A medir…':reading<=-119?'Silêncio':reading.toFixed(1)+' LUFS',5,14);
  return;
 }
 if(kind==='dynamic'){
  c.beginPath();values.history.forEach((v,i)=>{const x=i*w/Math.max(1,values.history.length-1),y=3+(h-6)*(-v/72);if(i)c.lineTo(x,y);else c.moveTo(x,y);});
  c.stroke();return;
 }
 if(kind==='level'||kind==='peak'){
  const metrics=kind==='level'?levels:[peak,maxPeak];
  metrics.forEach((v,i)=>{
   const y=2+i*h*.5;
   c.fillStyle=v>.95?colors.hot:colors.signal;
   c.fillRect(1,y,Math.max(0,(1+db(v)/72)*(w-2)),h*.42);
   c.font='11px system-ui';c.fillStyle='#fff';c.fillText((v>0?(20*Math.log10(v)).toFixed(1):'−∞')+' dBFS',4,y+11);
  });
  return;
 }
 c.fillStyle=over?colors.hot:colors.signal;c.font='13px system-ui';
 c.fillText(kind==='headroom'?(peak>0?(-20*Math.log10(peak)).toFixed(1)+' dB':'Sem sinal'):over?'Amostra perto de 0 dBFS ou acima':'Sem alerta na janela medida',5,17,w-10);
}
const db=v=>Math.max(-72,Math.min(0,20*Math.log10(v||1e-8)));
const valuesOf=data=>{
 let sum=0,peak=0;
 for(const x of data){sum+=x*x;peak=Math.max(peak,Math.abs(x));}
 return [Math.sqrt(sum/data.length),peak];
};
function loop(s){
 if(active!==s)return;
 s.frame=requestAnimationFrame(()=>loop(s));
 if(!s.channels)return;
 const now=performance.now();
 if(now-s.lastPaint<35)return;
 s.lastPaint=now;
 const inputs=s.rawChannels.map(a=>{a.getFloatTimeDomainData(s.channelBuffer);return valuesOf(s.channelBuffer)[0];});
 const raw=Math.max(...inputs);
 if(raw>=.001)s.signalUntil=now+450;
 const track=s.stream.getAudioTracks()[0];
 signal(track?.readyState==='live' && !track.muted && now<s.signalUntil,s.inputChannels===2?' · estéreo':' · mono duplicado em L/R',raw);
 for(const [i,a] of s.channels.entries()){
  const buffer=i?s.values.right:s.values.left;
  a.getFloatTimeDomainData(buffer);
  a.getByteFrequencyData(s.frequencyBins[i]);
  const [r,p]=valuesOf(buffer);
  s.values.levels[i]=r;s.peaks[i]=p;
 }
 stereoSpectrumMax(s.frequencyBands,...s.frequencyBins,s.values.spectrum);
 s.values.peak=Math.max(...s.peaks);
 if(s.started!==undefined){
  s.takePeak=Math.max(s.takePeak??0,s.values.peak);
  if(!s.finishing&&now-s.started>=2000&&s.takePeak===0&&!s.warnedSilent){
   s.warnedSilent=true;
   s.liveSignalWarning=true;
   say(raw>0?'Há sinal no microfone, mas não chega à mistura. Revê os níveis de entrada e saída.':'Ainda sem sinal no microfone. Confirma a entrada e se o microfone está silenciado.');
  }else if(!s.finishing&&s.liveSignalWarning&&s.takePeak>0){
   s.liveSignalWarning=false;
   say('A gravar localmente…');
  }
 }
 s.values.maxPeak=Math.max(s.values.peak,s.values.maxPeak);
 if(s.values.peak>=.999&&!s.values.over&&s.started!==undefined&&s.firstClip===undefined)s.firstClip=(performance.now()-s.started)/1000;
 s.values.over=s.values.peak>=.999;
 if(s.loudness && now-s.loudness.last>=100 && s.ctx.currentTime-s.loudness.start>=.4){
  s.loudness.last=now;
  for(const [i,a] of s.loudness.analysers.entries())a.getFloatTimeDomainData(s.loudness.buffers[i]);
  s.values.lufs=momentaryLufs(s.loudness.buffers,s.loudness.samples);
 }
 const [l,r]=s.values.levels;
 showSources(sourceLevels(s.role,inputs,Math.sqrt((l*l+r*r)/2)));
 s.values.balance=l+r>1e-5?(r-l)/(r+l):null;
 let dot=0;for(let i=0;i<s.values.left.length;i++)dot+=s.values.left[i]*s.values.right[i];
 s.values.corr=l*r>1e-10?Math.max(-1,Math.min(1,dot/(l*r*s.values.left.length))):null;
 s.values.history.push(db(Math.sqrt((l*l+r*r)/2)));if(s.values.history.length>85)s.values.history.shift();
 for(const [kind,c] of canvases)paint(c,kind,s.values);
 if(expanded&&expandedKind)paint(expanded,expandedKind,s.values);
 [...panel.querySelectorAll('.ctrl-vu > i')].forEach((meter,i)=>{
  const fraction=Math.max(0,1+db(s.values.levels[i])/72);
  meter.style.setProperty('--pilot-level',(fraction*100).toFixed(1)+'%');
 });
 if(s.started!==undefined){
  const elapsed=(now-s.started)/1000;
  el('label-time').textContent=clock(elapsed);
  const line=panel.querySelector('.ctrl-track:last-child .ctrl-track-line');
  line?.style.setProperty('--pilot-recorded',Math.min(100,elapsed/60*100).toFixed(1)+'%');
 }
}
function showSources(levels={}){
 for(const [key,{meter,text}] of Object.entries(sourceMeters)){
  const value=levels[key];
  const label=value==null?(key==='mix'?'Sem sinal':'Sem entrada separada'):(value>=.001?'Sinal detetado':'Sem sinal');
  meter.value=value==null?0:Math.max(0,1+db(value)/72);
  if(text.textContent!==label)text.textContent=label;
 }
}
function clock(t){
 const s=Math.floor(t);
 return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')+'.'+String(Math.floor((t-s)*1000)).padStart(3,'0');
}
function buildRecorderGraph(s){
 const ctx=s.ctx;
 const source=ctx.createMediaStreamSource(s.stream);
 // WebAudio's splitter outputs silence for a channel that is absent.
 // For a mono mic, explicitly send its only channel to both output sides.
 s.inputChannels=source.mediaStream.getAudioTracks()[0]?.getSettings?.().channelCount>=2?2:1;
 s.role=inputRole.value;
 const split=ctx.createChannelSplitter(2);
 const merge=ctx.createChannelMerger(2);
 const l=ctx.createGain(),r=ctx.createGain(),out=ctx.createGain();
 s.mixNodes={l,r,out};
 s.consoleOutput=out;
 source.connect(split);
 // Keep analyser branches in the rendered graph without audible loopback.
 const muteMonitor=ctx.createGain();muteMonitor.gain.value=0;muteMonitor.connect(ctx.destination);
 s.rawChannels=Array.from({length:s.inputChannels},(_,i)=>{
  const a=ctx.createAnalyser();a.fftSize=1024;split.connect(a,i);a.connect(muteMonitor);return a;
 });
 s.signalUntil=-Infinity;
 split.connect(l,0);l.connect(merge,0,0);
 if(s.inputChannels===2){split.connect(r,1);r.connect(merge,0,1);}
 else l.connect(merge,0,1);
 merge.connect(out);
 const destination=ctx.createMediaStreamDestination();
 out.connect(destination);
 s.processed=destination.stream;
 const outputSplit=ctx.createChannelSplitter(2);
 out.connect(outputSplit);
 s.channels=Array.from({length:2},(_,i)=>{
  const a=ctx.createAnalyser();a.fftSize=1024;outputSplit.connect(a,i);a.connect(muteMonitor);return a;
 });
 const samples=Math.round(ctx.sampleRate*.4),fftSize=2**Math.ceil(Math.log2(samples));
 if(typeof ctx.createIIRFilter==='function'&&fftSize<=32768){
  const [shelf,highpass]=kWeighting(ctx.sampleRate);
  const analysers=Array.from({length:2},(_,i)=>{
   const a=ctx.createAnalyser();a.fftSize=fftSize;
   const high=ctx.createIIRFilter(...shelf),low=ctx.createIIRFilter(...highpass);
   outputSplit.connect(high,i);high.connect(low);low.connect(a);a.connect(muteMonitor);return a;
  });
  s.loudness={analysers,buffers:analysers.map(()=>new Float32Array(fftSize)),samples,start:ctx.currentTime,last:-Infinity};
 }
 s.channelBuffer=new Float32Array(1024);
 s.peaks=[0,0];
 s.frequencyBins=s.channels.map(a=>new Uint8Array(a.frequencyBinCount));
 s.frequencyBands=spectrumBands(s.frequencyBins[0].length);
 s.values={spectrum:new Uint8Array(s.frequencyBands.length),levels:[0,0],left:new Float32Array(1024),right:new Float32Array(1024),history:[],lufs:null,mono:s.inputChannels===1,maxPeak:0,peak:0,over:false};
 s.lastPaint=0;
 display();updateMix();loop(s);
}

function startRecorder(stream,kind){
 let failure;
 for(const type of formats[kind]){
  if(!globalThis.MediaRecorder?.isTypeSupported?.(type))continue;
  try{return recorderFor(stream,type);}catch(error){failure=error;}
 }
 throw failure||new Error('O navegador não consegue gravar no formato escolhido.');
}

async function listMics(){
 try {
  const current=mic.value;
  const devices=[...new Map((await navigator.mediaDevices.enumerateDevices())
   .filter(x=>x.kind==='audioinput'&&x.deviceId&&x.deviceId!=='default'&&x.deviceId!=='communications')
   .map(x=>[x.deviceId,x])).values()];
  for(const old of [...mic.options].slice(1))old.remove();
  for(const [i,device] of devices.entries()){
   const option=new Option(device.label||'Microfone '+(i+1),device.deviceId);
   mic.add(option);
  }
  if([...mic.options].some(x=>x.value===current))mic.value=current;
  deviceNote.textContent=current&&!mic.value?'A entrada escolhida já não está disponível. Confirma a entrada antes de gravar.':
   devices.length?'Entradas detetadas pelo navegador: '+devices.length+'.':'O navegador não listou entradas individuais. Podes usar a entrada predefinida do dispositivo.';
 }catch{deviceNote.textContent='O navegador não indicou as entradas disponíveis. Podes usar a entrada predefinida do dispositivo.';}
}
function captureError(error){
 if(error?.name==='NotAllowedError')return 'O microfone não foi autorizado. Permite o acesso nas definições deste site no navegador e tenta de novo.';
 if(error?.name==='NotFoundError'||error?.name==='OverconstrainedError')return 'Microfone não encontrado. Liga-o ou escolhe a entrada predefinida do dispositivo.';
 if(error?.name==='NotReadableError'||error?.name==='AbortError')return 'Não foi possível abrir o microfone. Confirma a ligação e fecha outras aplicações que o estejam a usar.';
 return error?.message||'Não foi possível abrir o microfone.';
}
function recorderFor(stream,type){
 const r=new MediaRecorder(stream,{mimeType:type});
 const chunks=[];
 const result=new Promise((resolve,reject)=>{
  r.ondataavailable=event=>{if(event.data?.size)chunks.push(event.data);};
  r.onerror=()=>reject(new Error('O navegador interrompeu a gravação.'));
  r.onstop=()=>chunks.length?resolve(new Blob(chunks,{type:r.mimeType||type})):reject(new Error('A gravação ficou sem dados.'));
 });
 result.catch(()=>{});
 return {r,result};
}
function labelPcmWav(parts,frames,channels,sampleRate){
 const length=frames*channels*3;
 if(!frames||parts.reduce((n,x)=>n+x.byteLength,0)!==length)throw new Error('Captação PCM incompleta.');
 const padding=length%2,header=new ArrayBuffer(44),out=new DataView(header);
 const word=(offset,value)=>[...value].forEach((x,i)=>out.setUint8(offset+i,x.charCodeAt(0)));
 word(0,'RIFF');out.setUint32(4,36+length+padding,true);word(8,'WAVE');word(12,'fmt ');
 out.setUint32(16,16,true);out.setUint16(20,1,true);out.setUint16(22,channels,true);
 out.setUint32(24,sampleRate,true);out.setUint32(28,sampleRate*channels*3,true);
 out.setUint16(32,channels*3,true);out.setUint16(34,24,true);
 word(36,'data');out.setUint32(40,length,true);
 return new Blob([header,...parts,...(padding?[new Uint8Array(1)]:[])],{type:'audio/wav'});
}
async function prepareLabelPcm(s){
 if(!s.ctx.audioWorklet||typeof AudioWorkletNode!=='function')return null;
 const path=new URL('./label-pcm-worklet.mjs',import.meta.url);
 await s.ctx.audioWorklet.addModule(path.href);
 const channels=s.inputChannels,rate=s.ctx.sampleRate;
 const node=new AudioWorkletNode(s.ctx,'label-pcm-capture',{
  numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],
  channelCount:2,channelCountMode:'explicit',channelInterpretation:'discrete',
  processorOptions:{channels},
 });
 const parts=[];
 let total=0,finished=false,resolveResult,timer;
 const maxBytes=Math.floor(rate*360)*channels*3;
 const result=new Promise(resolve=>{resolveResult=resolve;});
 const settle=value=>{if(finished)return;finished=true;clearTimeout(timer);parts.length=0;resolveResult(value);};
 node.port.onmessage=({data})=>{
  if(finished)return;
  if(data.pcm instanceof ArrayBuffer&&data.pcm.byteLength>0){
   total+=data.pcm.byteLength;
   if(total>maxBytes){settle(null);return;}
   parts.push(data.pcm);
  }
  if(data.done===true){
   try{settle(labelPcmWav(parts,data.frames,channels,rate));}catch{settle(null);}
  }
 };
 node.onprocessorerror=()=>settle(null);
 s.consoleOutput.connect(node);
 node.connect(s.ctx.destination); // AudioWorklet writes only silence to the speakers.
 return {
  rate,channels,
  start:()=>node.port.postMessage('start'),
  stop:()=>{if(!finished){node.port.postMessage('stop');timer=setTimeout(()=>settle(null),1800);}return result;},
  close:()=>{settle(null);node.port.close();node.disconnect();},
 };
}
function clean(s){
 clearTimeout(s.timer);cancelAnimationFrame(s.frame);
 s.pcm?.close();
 s.stream?.getTracks().forEach(x=>x.stop());
 s.processed?.getTracks().forEach(x=>x.stop());
 if(s.ctx?.state!=='closed')void s.ctx?.close().catch(()=>{});
 if(cameraDialog.open&&cameraLarge.srcObject)cameraDialog.close();
 showSources();
 preview.pause();preview.srcObject=null;preview.hidden=true;cameraOff.hidden=false;
 if(active===s)active=null;
 signal(false);
 el('label-countdown').textContent='● Iniciar gravação';
 for(const [kind,c] of canvases)paint(c,kind,null);
 if(expanded&&expandedKind)paint(expanded,expandedKind,null);
 for(const meter of panel.querySelectorAll('.ctrl-vu > i'))meter.style.setProperty('--pilot-level','0%');
}
async function pcmHasSamples(blob){
 // Locally generated PCM WAV begins with a 44-byte header. Every following nonzero byte
 // belongs to a nonzero PCM sample (the optional final RIFF padding byte is zero).
 // Scan in small chunks so a long, silent take does not need a full WAV copy.
 const chunkSize=256*1024;
 for(let offset=44;offset<blob.size;offset+=chunkSize){
  const block=new Uint8Array(await blob.slice(offset,offset+chunkSize).arrayBuffer());
  if(block.some(value=>value!==0))return true;
 }
 return false;
}
async function compressedHasSamples(blob){
 if(!AudioCtx||!blob?.size)return null;
 let context;
 try{
  context=new AudioCtx();
  const decoded=await context.decodeAudioData(await blob.arrayBuffer());
  for(let channel=0;channel<decoded.numberOfChannels;channel++){
   const samples=decoded.getChannelData(channel);
   if(samples.some(value=>Math.abs(value)>1e-6))return true;
  }
  return false;
 }catch{return null;}
 finally{if(context)void context.close().catch(()=>{});}
}
async function finish(){
 const s=active;
 if(!s||s.finishing)return;
 if(s.monitorOnly){clean(s);display();say('Teste de entrada terminado.');return;}
 s.finishing=true;busy=true;display();
 try {
  if(s.started===undefined) {
   say('Gravação cancelada.');
   return;
  }
  const pcm=s.pcm?.stop();
  if(s.audio?.r.state==='recording')s.audio.r.stop();
  if(s.video?.r.state==='recording')s.video.r.stop();
  if(s.trial){
   const wav=await wavFromAudio(await s.audio.result,s.maxSeconds);
   if(!await pcmHasSamples(wav)){
    say('Não foi gravado som. O teste gratuito continua disponível. Confirma a entrada e os níveis.');
    return;
   }
   take={audio:wav,wav,video:null,trial:true,recordedAt:s.recordedAt,operation:s.operation};
   s.keepTrial=true;
   showTake();
   try{await confirmTrial(take);}
   catch(error){
    take.captureWarning='A gravação foi captada, mas o teste ainda não foi confirmado. Mantém esta página aberta e volta a tentar a descarga.';
    say(take.captureWarning);return;
   }
   say('Gravação de teste pronta para ouvir e descarregar em WAV.');
   if(!document.hidden)requestAnimationFrame(()=>{if(!openExport.disabled)openExport.focus();});
   return;
  }
  let wav=pcm?await pcm:null;
  if(!wav&&!s.audio)throw new Error('Não foi possível captar o áudio neste navegador.');
  let audio=wav||await s.audio.result;
  let captureWarning='',usedBackup=false;
  if(wav&&!await pcmHasSamples(wav)){
   const backup=await s.audio?.result.catch(()=>null);
   if(await compressedHasSamples(backup)===true){
    // Prefer recoverable audio over an empty worklet take.
    audio=backup;wav=null;usedBackup=true;
   }else{
    captureWarning='O WAV captado não contém sinal de áudio. Podes guardá-lo, mas para gravar som confirma a entrada e a mistura.';
   }
  }else if(!wav&&!(s.takePeak>0)){
   const hasSamples=await compressedHasSamples(audio);
   if(hasSamples!==true)captureWarning=hasSamples===false?
    'A gravação não contém sinal de áudio detetável. Podes guardá-la, mas para gravar som confirma a entrada e a mistura.':
    'Não foi possível confirmar sinal de áudio. Ouve a gravação antes de a descarregar.';
  }
  let video=null;
  try {video=s.video?await s.video.result:null;}catch{}
  take={audio,video,captureWarning,...(wav?{wav}:{}),recordedAt:s.recordedAt,operation:crypto.randomUUID()};
  el('label-capture-format').textContent=wav
   ? 'Original: WAV PCM de 24 bits · '+new Intl.NumberFormat('pt-PT').format(s.pcm.rate)+' Hz · '+(s.pcm.channels===1?'mono':'estéreo')+'.'
   : usedBackup?'O áudio foi recuperado da gravação de segurança. O WAV é convertido dessa gravação.':s.ownerCapture?'Captação PCM indisponível neste navegador. O WAV é convertido da gravação comprimida de segurança.':'';
  showTake();
  void presentOwnerSom(take);
  const clip=s.firstClip;
  el('label-analysis').textContent=Number.isFinite(clip)?'Pico junto a 0 dBFS aos '+clock(clip)+'; reduz o ganho se ouvires distorção.':'Não foi detetado um pico a 0 dBFS durante a medição disponível.';
  say(captureWarning||(s.video&&!video?'O áudio está disponível. O navegador não conseguiu guardar o vídeo.':'Gravação pronta para ouvir e descarregar.'));
  if(!document.hidden){requestAnimationFrame(()=>{if(!openExport.disabled)openExport.focus();});}
 }catch(error){say(error.message);}
 finally{
  if(s.trial&&s.operation&&!s.keepTrial)await trialRequest('cancel',s.operation).catch(()=>{});
  clean(s);busy=false;display();
 }
}
const inputOptions=()=>({echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:{ideal:2},...(mic.value?{deviceId:{exact:mic.value}}:{})});
testInput.onclick=async()=>{
 if(active?.monitorOnly){await finish();return;}
 if(active||busy||!available())return;
 const s={monitorOnly:true};busy=true;display();setMicState('pending');
 try {
  if(!navigator.mediaDevices?.getUserMedia||!AudioCtx)throw new Error('Este navegador não permite testar a entrada.');
  s.ctx=new AudioCtx();const resumed=s.ctx.resume();resumed.catch(()=>{});
  s.stream=await navigator.mediaDevices.getUserMedia({audio:inputOptions(),video:false});await resumed;await allow();
  active=s;watchInput(s);buildRecorderGraph(s);void listMics();
  s.timer=setTimeout(()=>void finish(),60000);
  say('Microfone ligado para teste. Fala ou toca e verifica os medidores. Ainda não está a gravar.');
 }catch(error){clean(s);micFailure(error);say(captureError(error));}
 finally{busy=false;display();}
};
async function start(){
 if(busy||(active&&!active.monitorOnly)||!available())return;
 // Stop the monitor without awaiting, keeping this tap available for permission.
 if(active?.monitorOnly)clean(active);
 busy=true;display();
 el('label-countdown').textContent='A preparar…';
 const s={};
 try{
  const video=!trialMode&&camera.checked;
  if(!navigator.mediaDevices?.getUserMedia||!AudioCtx||(!somOwner&&!supported('audio'))||(video&&!supported('video')))throw new Error('Este navegador não suporta o modo escolhido. Experimenta apenas áudio.');
  // Request permissions and activate WebAudio within the initial tap, not
  // after a network request. Recheck access before starting capture.
  s.ctx=new AudioCtx();
  const resumed=s.ctx.resume();resumed.catch(()=>{});
  const inputs=inputOptions();
  say(video?'A ligar o microfone e a câmara…':'A ligar o microfone…');
  setMicState('pending');
  s.stream=await navigator.mediaDevices.getUserMedia({audio:inputs,video:video?{width:{ideal:640},height:{ideal:480},frameRate:{ideal:24}}:false});
  await resumed;
  const permission=await allow();
  s.ownerCapture=permission.unlimited===true;
  if(permission.trial===true){s.trial=true;s.maxSeconds=60;}
  clearTake();
  active=s;
  watchInput(s);
  buildRecorderGraph(s);
  if(s.ownerCapture){
   try{s.pcm=await prepareLabelPcm(s);}catch{}
  }
  // Also record a compressed backup if the browser offers one. It is not
  // used for Original downloads or handoff when the PCM capture succeeds.
  try{s.audio=startRecorder(s.processed,'audio');}
  catch(error){if(!s.pcm)throw error;}
  if(video)s.video=startRecorder(new MediaStream([...s.processed.getAudioTracks(),...s.stream.getVideoTracks()]),'video');
  if(s.trial){
   s.operation=crypto.randomUUID();
   await trialRequest('reserve',s.operation);
   if(active!==s||s.finishing){await trialRequest('cancel',s.operation).catch(()=>{});return;}
  }
  void listMics();
  if(video){
   preview.srcObject=s.stream;preview.hidden=false;cameraOff.hidden=true;
   preview.play().catch(()=>{});
  }
  el('label-time').textContent='00:00.000';
  busy=false;display();
  for(const n of [5,4,3,2,1]){
   if(active!==s||s.finishing)return;
   el('label-countdown').textContent=String(n);
   say('A gravação começa em '+n+'…');
   await new Promise(resolve=>setTimeout(resolve,1000));
  }
  if(active!==s||s.finishing)return;
  s.pcm?.start();
  try{s.audio?.r.start(250);}catch(error){if(!s.pcm)throw error;s.audio=null;}
  s.video?.r.start(250);
  s.started=performance.now();s.recordedAt=new Date().toISOString();
  s.timer=setTimeout(()=>void finish(),s.trial?s.maxSeconds*1000:360000);
  el('label-countdown').textContent='Agora · A gravar';
  say('A gravar localmente…');
 }catch(error){
  if(s.audio?.r.state==='recording')s.audio.r.stop();
  if(s.video?.r.state==='recording')s.video.r.stop();
  if(s.trial&&s.operation)await trialRequest('cancel',s.operation).catch(()=>{});
  if(s.ctx||s.stream)clean(s);
  micFailure(error);
  say(camera.checked&&error?.name==='NotAllowedError'?'O microfone ou a câmara não foi autorizado. Revê as permissões deste site no navegador.':captureError(error));
 }finally{
  if(active!==s)el('label-countdown').textContent='● Iniciar gravação';
  busy=false;display();
 }
}
recordTop.onclick=()=>void start();
stopTop.onclick=()=>void finish();
play.onclick=()=>{if(take?.audio)void player.play().catch(()=>say('Não foi possível reproduzir a gravação.'));};

async function wavFromAudio(blob,maxSeconds=null){
 if(!AudioCtx)throw new Error('Este navegador não consegue preparar WAV.');
 const context=new AudioCtx();
 try {
  const decoded=await context.decodeAudioData(await blob.arrayBuffer());
  const samplesCount=maxSeconds===null?decoded.length:Math.min(decoded.length,Math.floor(decoded.sampleRate*maxSeconds));
  const channels=decoded.numberOfChannels,length=samplesCount*channels*2;
  const bytes=new ArrayBuffer(44+length),out=new DataView(bytes);
  const word=(offset,value)=>[...value].forEach((x,i)=>out.setUint8(offset+i,x.charCodeAt(0)));
  word(0,'RIFF');out.setUint32(4,36+length,true);word(8,'WAVE');word(12,'fmt ');
  out.setUint32(16,16,true);out.setUint16(20,1,true);out.setUint16(22,channels,true);
  out.setUint32(24,decoded.sampleRate,true);out.setUint32(28,decoded.sampleRate*channels*2,true);
  out.setUint16(32,channels*2,true);out.setUint16(34,16,true);
  word(36,'data');out.setUint32(40,length,true);
  const data=Array.from({length:channels},(_,i)=>decoded.getChannelData(i));
  for(let n=0,pos=44;n<samplesCount;n++)for(const samples of data){
   const value=Math.max(-1,Math.min(1,samples[n]));
   out.setInt16(pos,value<0?value*32768:value*32767,true);pos+=2;
  }
  return new Blob([bytes],{type:'audio/wav'});
 }finally{void context.close().catch(()=>{});}
}
const verifySomOwner=async()=>{
 try{const data=await allow(null,{quotaOptional:true});return data.som2030===true&&data.unlimited===true;}
 catch{return false;}
};
async function presentOwnerSom(expectedTake){
 if(!somEnabled||!somOwner||!expectedTake||somTake===expectedTake)return;
 somTake=expectedTake;
 let ctx;
 try{
  somLoading??=import('./som2030-panel.mjs').finally(()=>{somLoading=null;});
  const api=await somLoading;
  if(take!==expectedTake||!somEnabled||!somOwner)return;
  ctx=new AudioCtx();
  const buffer=await ctx.decodeAudioData(await expectedTake.audio.arrayBuffer());
  if(take!==expectedTake||!somEnabled||!somOwner)return;
  somPanel??=api.mountSom2030(ownerSomHost,{lang:'pt',canExport:()=>somOwner,authorizeExport:verifySomOwner,onStart:verifySomOwner,beforePlayback:async()=>{if(!await verifySomOwner())return false;player.pause();return true;}});
  somPanel.setSource({
   channels:Array.from({length:Math.min(2,buffer.numberOfChannels)},(_,i)=>buffer.getChannelData(i)),
   sampleRate:buffer.sampleRate,title:'STUDIOSB6L LABEL',
  });
 }catch{if(take===expectedTake){somTake=null;say('O Som 2030 ficou indisponível. A gravação original está intacta.');}}
 finally{if(ctx)void ctx.close().catch(()=>{});}
}
openMesa.onclick=async()=>{
 if(!somMesa||!take?.audio||busy||active)return;
 const expectedTake=take;
 // Open synchronously under the explicit user gesture. The new tab is kept
 // separate so the original recording remains available here.
 let tab;
 try{tab=window.open('about:blank','_blank');if(tab)tab.opener=null;}
 catch{try{tab?.close();}catch{}tab=null;}
 busy=true;display();
 try{
  const permission=await allow(null,{quotaOptional:true});
  if(permission.som2030Mesa!==true||!permission.som2030HandoffSession||take!==expectedTake)throw new Error('A Mesa não está disponível nesta sessão.');
  const {publishLabelTake}=await import('./som2030-label-transfer.mjs');
  expectedTake.wav??=await wavFromAudio(expectedTake.audio);
  if(take!==expectedTake||!somMesa)throw new Error('A gravação mudou antes de abrir a Mesa.');
  const url=await publishLabelTake(expectedTake.wav,{sessionKey:permission.som2030HandoffSession});
  if(tab&&!tab.closed){tab.location.replace(url);say('Gravação preparada para abrir na Mesa, neste navegador.');}
  else{
   mesaReady.href=url;mesaReady.hidden=false;mesaReady.focus();
   say('Escolhe «Abrir passagem local» para continuar na Mesa.');
  }
 }catch(error){try{tab?.close();}catch{}say(error.message||'Não foi possível abrir a Mesa. A gravação não mudou.');}
 finally{busy=false;display();}
};
function exportFile(kind,s){
 if(kind==='wav')return {name:'studiosb6l-label.wav',mime:'audio/wav',extension:'.wav'};
 const extension=s.video.type.includes('mp4')?'.mp4':'.webm';
 return {name:'studiosb6l-label'+extension,mime:extension==='.mp4'?'video/mp4':'video/webm',extension};
}
async function save(kind){
 if(busy||active||!take||!['wav','both'].includes(kind))return;
 const s=take;
 const withVideo=kind==='both';
 if(withVideo&&(s.trial||!s.video?.size))return;
 busy=true;display();
 try{
  const c=readCredits(),file=exportFile('wav',s);
  let handle=null;
  // The native picker must be invoked during this tap, before any async conversion or network call.
  // Android may open a picker that never lets the user finish saving.
  // Keep the link-based browser download on phones even when the API exists.
  const touchDownload=/Android|iPhone|iPad/i.test(navigator.userAgent)||matchMedia('(pointer: coarse)').matches;
  if(!withVideo&&!touchDownload&&typeof window.showSaveFilePicker==='function'){
   try{
    handle=await window.showSaveFilePicker({suggestedName:file.name,types:[{accept:{[file.mime]:[file.extension]}}]});
   }catch(error){
    if(error.name==='AbortError'){say('Descarga cancelada.');return;}
    if(!['SecurityError','NotSupportedError','TypeError'].includes(error.name))throw error;
   }
  }
  say('A preparar a descarga…');
  s.wav??=await wavFromAudio(s.audio);
  const key=JSON.stringify(c);
  if(s.writtenCredits?.key!==key){clearDownload('wav');clearDownload('video');s.writtenCredits={key,blob:await embedWavCredits(s.wav,c)};}
  const blob=s.writtenCredits.blob;
  const sourceStatus=await inspectSealSource(s.wav);
  if(sourceStatus!=='no_credential_found')throw new Error('Selo não emitido: não foi possível confirmar a proveniência da gravação original.');
  const videoFile=withVideo?exportFile('video',s):null;
  if(withVideo&&!window.confirm('Não foi possível verificar a proveniência do vídeo. Continuar com o vídeo sem selo e o WAV com selo?'))return;
  if(s.trial){
   if(kind!=='wav')throw new Error('O teste gratuito permite descarregar apenas o WAV desta gravação.');
   await confirmTrial(s);
   await trialRequest('download',s.operation);
  }else await allow(s.operation);
  const wavSeal=await createB6LSeal(blob,file.name,'label',sourceStatus);
  if(handle){
   let output;
   try{
    output=await handle.createWritable();
    await output.write(blob);
    await output.close();
    downloadB6LSeal(wavSeal,file.name);
    say('Descarga finalizada com selo criptográfico.');
    return;
   }catch{await output?.abort?.().catch(()=>{});}
  }
  download('wav',blob,file.name);
  downloadB6LSeal(wavSeal,file.name);
  if(withVideo)download('video',s.video,videoFile.name);
  say(withVideo
   ? 'WAV com selo e vídeo sem selo: confirma as transferências no navegador.'
   : 'Descarga pedida. Confirma nas transferências do navegador. Se não arrancar, toca em «Guardar ficheiro».');
 }catch(error){say(error.message);}
 finally{busy=false;display();}
}
continueDownload.onclick=()=>void save(saveBoth.checked&&!saveBoth.disabled?'both':'wav');
saveCredits.onclick=async()=>{
 if(!take||take.trial||busy||active)return;
 let fields;try{fields=readCredits();}catch(error){say(error.message);return;}
 try{
  const name='studiosb6l-creditos.txt',blob=new Blob([creditText(fields)+'\n'],{type:'text/plain;charset=utf-8'});
  const seal=await createB6LSeal(blob,name,'label','new_metadata');
  const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  downloadB6LSeal(seal,name);say('Ficha de créditos descarregada com selo criptográfico.');
 }catch(error){say(error.message||'Não foi possível gerar o selo criptográfico.');}
};
navigator.mediaDevices?.addEventListener?.('devicechange',()=>{
 if(micAuthorized)void listMics();
 active?.checkInput?.();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)void finish();});
window.addEventListener('pagehide',()=>{
 const s=active;
 if(s){if(s.audio?.r.state==='recording')s.audio.r.stop();if(s.video?.r.state==='recording')s.video.r.stop();clean(s);}
 clearTake();somPanel?.destroy();somPanel=null;
});
for(const [kind,c] of canvases)paint(c,kind,null);
showIsrc();display();
allow().catch(error=>say(error.message)).finally(display);
