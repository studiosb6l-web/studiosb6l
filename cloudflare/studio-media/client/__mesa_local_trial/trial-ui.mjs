import {createLocalTrial} from './trial-controller.mjs';

const file=document.querySelector('#audio');
const status=document.querySelector('#status');
const listen=document.querySelector('#listen');
const retry=document.querySelector('#retry');
const trial=createLocalTrial();
let audioContext=null,source=null,closed=false;
function setReady(){status.textContent='Pré-escuta pronta. Ao sair ou recarregar, o áudio é eliminado do ensaio.';listen.disabled=false;retry.hidden=true;}
async function checkAvailability(){
 try{
  if(await trial.status()){if(!closed){status.textContent='Escolhe um ficheiro para testar.';file.disabled=false;}}
  else if(!closed)status.textContent='Não há um crédito disponível para esta conta.';
 }catch{if(!closed)status.textContent='De momento, não foi possível verificar o crédito.';}
}
await checkAvailability();
file.onchange=async()=>{
 const selected=file.files[0];
 file.value='';
 if(!selected)return;
 file.disabled=true;
 status.textContent='A processar no teu aparelho…';
 try{
  if(await trial.start(selected)&&!closed)setReady();
 }catch(e){
  if(closed)return;
  retry.hidden=!trial.canRetry();
  if(!retry.hidden){status.textContent='Não foi possível confirmar o crédito. Podes tentar novamente.';return;}
  if(['too_long','file_too_large','invalid_file','unsupported_audio','invalid_duration','decode_timeout'].includes(e.message)){
   status.textContent='O ficheiro não abriu ou excede os 5 minutos ou 50 MB. Experimenta outro.';
   file.disabled=false;
  }else{
   status.textContent='Não foi possível abrir o teste para esta conta.';
   file.disabled=false;
  }
 }
};
retry.onclick=async()=>{
 retry.disabled=true;
 try{if(await trial.retry()&&!closed)setReady();}
 catch{if(!closed){retry.hidden=!trial.canRetry();status.textContent='Não foi possível confirmar o crédito.';}}
 finally{retry.disabled=false;}
};
listen.onclick=async()=>{
 try{
  const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
  audioContext ||= new Audio();
  await audioContext.resume();
  const buffer=trial.preview();
  if(!buffer||closed)return;
  source?.stop();
  source=audioContext.createBufferSource();
  const active=source;
  active.buffer=buffer;
  active.onended=()=>{active.disconnect();if(source===active)source=null;};
  active.connect(audioContext.destination);
  active.start();
 }catch{status.textContent='Não foi possível tocar a pré-escuta neste navegador.';}
};
addEventListener('pagehide',()=>{
 closed=true;trial.clear();try{source?.stop();}catch{}source=null;
 audioContext?.close().catch(()=>{});audioContext=null;
 file.value='';file.disabled=true;listen.disabled=true;retry.hidden=true;
 status.textContent='A pré-escuta foi eliminada.';
});
addEventListener('pageshow', event=>{if(event.persisted){closed=false;void checkAvailability();}});
