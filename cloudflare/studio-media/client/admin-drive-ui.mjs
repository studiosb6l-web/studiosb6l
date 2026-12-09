import {createOwnerDriveChoices} from './admin-drive-export.mjs';

const mount=document.querySelector('[data-owner-drive-export]');
if(mount?.getAttribute('data-b6l-owner-drive-trial')==='enabled'){
 const choice=createOwnerDriveChoices(document,{ownerVerified:true,featureEnabled:true});
 const status=document.createElement('p');
 status.setAttribute('role','status');
 status.textContent='Ensaio privado. O envio para o Google Drive ainda não está ligado.';
 mount.append(choice.element,status);
 mount.hidden=false;
 window.b6lOwnerDriveBackup=Object.freeze({
  // Trial mode does not request the handoff of any output files.
  readyForCopies:()=>false,
  hasSelection:()=>false,
  offer(){
   const selected=choice.selected();
   if(selected.length)status.textContent='Descarga local. A cópia para '+(selected.length===2?'os dois Drives':selected[0]==='personal'?'o Drive pessoal':'o Drive STUDIOS B6L')+' ainda não foi enviada.';
  }
 });
}
