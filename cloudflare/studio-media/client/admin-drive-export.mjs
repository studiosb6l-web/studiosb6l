const DRIVE='https://www.googleapis.com';
const destinations=Object.freeze({
 personal:{email:'bpsf1974@gmail.com',label:'Drive pessoal (BPSF)'},
 studio:{email:'studiosb6l@gmail.com',label:'Drive STUDIOS B6L'}
});
const fileId=/^[\w-]{8,180}$/;
const acceptedMedia=new Set(['audio/wav','audio/x-wav','audio/mpeg','audio/mp3','audio/webm','video/mp4','video/webm','application/zip']);
const safeName=name=>typeof name==='string'&&name.length>0&&name.length<=180&&!/[\\/\u0000-\u001f\u007f]/.test(name);
const headersFor=token=>({Authorization:'Bearer '+token});
async function checkedJson(response,step){
 if(!response.ok)throw Error(step+': '+response.status);
 return response.json();
}
export function normalizeDestinations(selected){
 if(!Array.isArray(selected)||selected.length>2||selected.some(key=>!Object.hasOwn(destinations,key)))throw Error('Destino inválido.');
 return [...new Set(selected)];
}
export function createOwnerDriveChoices(document,{ownerVerified=false,featureEnabled=false}={}){
 if(!ownerVerified||!featureEnabled)return null;
 const root=document.createElement('fieldset');
 const legend=document.createElement('legend');legend.textContent='Guardar também uma cópia no Drive';root.append(legend);
 for(const [key,dest] of Object.entries(destinations)){
  const label=document.createElement('label'),input=document.createElement('input');
  input.type='checkbox';input.name='owner-drive-destination';input.value=key;
  label.append(input,document.createTextNode(' '+dest.label));root.append(label);
 }
 const hint=document.createElement('p');hint.textContent='Sem seleção, o ficheiro só é descarregado. As duas opções podem ser selecionadas.';
 root.append(hint);
 return {element:root,selected:()=>[...root.querySelectorAll('input:checked')].map(e=>e.value)};
}
// This draft uses a consent adapter provided by the caller. No bearer token, destination
// override or billing switch may come from a public page, URL, storage, or the file itself.
export async function saveOwnerExportCopies({ownerVerified,featureEnabled,selected,file,name,consent,fetcher=globalThis.fetch,signal}){
 const targets=normalizeDestinations(selected);
 if(!targets.length)return [];
 if(!ownerVerified||!featureEnabled)throw Error('Envio para o Drive indisponível.');
 if(!(file instanceof Blob)||!file.size||!acceptedMedia.has(file.type)||!safeName(name)||typeof consent!=='function')throw Error('Exportação inválida.');
 const results=[];
 for(const key of targets){
  try{
   if(signal?.aborted)throw Error('Cancelado.');
   const grant=await consent(key);
   const token=grant?.accessToken,folder=grant?.folderId;
   if(typeof token!=='string'||!token||!fileId.test(folder??''))throw Error('Falta autorização deste destino.');
   const auth=headersFor(token),opts={headers:auth,redirect:'error',signal};
   const actual=await checkedJson(await fetcher(DRIVE+'/drive/v3/about?fields=user(emailAddress)',opts),'Conta Google');
   if(actual.user?.emailAddress?.toLowerCase()!==destinations[key].email)throw Error('A conta Google não corresponde ao destino.');
   const metadata=await checkedJson(await fetcher(DRIVE+'/drive/v3/files/'+folder+'?fields=id,mimeType,shared,trashed,ownedByMe,capabilities(canAddChildren)',opts),'Pasta Google');
   if(metadata.id!==folder||metadata.mimeType!=='application/vnd.google-apps.folder'||metadata.shared!==false||metadata.trashed!==false||metadata.ownedByMe!==true||metadata.capabilities?.canAddChildren!==true)throw Error('A pasta tem de ser privada e pertencer à conta escolhida.');
   const started=await fetcher(DRIVE+'/upload/drive/v3/files?uploadType=resumable&fields=id,parents,size,webViewLink',{
    method:'POST',headers:{...auth,'Content-Type':'application/json','X-Upload-Content-Type':file.type,'X-Upload-Content-Length':String(file.size)},
    body:JSON.stringify({name,parents:[folder],mimeType:file.type}),redirect:'error',signal
   });
   if(!started.ok)throw Error('Início do envio: '+started.status);
   const loc=started.headers.get('Location'); const url=new URL(loc||'about:blank');
   if(url.origin!==DRIVE||url.pathname!=='/upload/drive/v3/files'||!url.searchParams.get('upload_id')||url.username||url.password)throw Error('Destino de envio inesperado.');
   const sent=await checkedJson(await fetcher(url.href,{method:'PUT',headers:{...auth,'Content-Type':file.type,'Content-Range':'bytes 0-'+(file.size-1)+'/'+file.size},body:file,redirect:'error',signal}),'Envio');
   if(!fileId.test(sent.id??'')||!Array.isArray(sent.parents)||!sent.parents.includes(folder)||Number(sent.size)!==file.size)throw Error('O Drive não confirmou o ficheiro completo.');
   results.push({key,ok:true,id:sent.id});
  }catch(e){results.push({key,ok:false,error:String(e?.message||'Envio falhou.')});}
 }
 return results;
}
