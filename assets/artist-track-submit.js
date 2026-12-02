(()=>{'use strict';
// File storage suspended by the founder on 02/12/2026. No configuration override.
const button=document.getElementById('track-submit');
if(button){button.disabled=true;button.hidden=true;button.setAttribute('aria-disabled','true');}
const files=document.getElementById('artist-audio-files');
if(files){files.disabled=true;files.value='';}
const message=document.getElementById('track-upload-message');
if(message)message.textContent='O envio de ficheiros está suspenso. Não são aceites carregamentos nem aumentos de armazenamento mediante pagamento.';
})();
