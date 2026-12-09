const dbName='b6l-som2030-handoff-v1';
const storeName='takes';
const keepFor=90_000;
const maxBytes=250*1024*1024;
const sessionKeyShape=/^[0-9a-f]{64}$/;
const wavMime=new Set(['audio/wav','audio/x-wav','audio/wave','audio/vnd.wave']);

const requestResult=request=>new Promise((resolve,reject)=>{
  let blocked=false;
  request.onblocked=()=>{blocked=true;reject(new Error('Fecha os outros separadores do estúdio e tenta de novo.'));};
  request.onsuccess=()=>{if(blocked)request.result.close();else resolve(request.result);};
  request.onerror=()=>reject(request.error||new Error('Não foi possível abrir o armazenamento local.'));
});
const settled=tx=>new Promise((resolve,reject)=>{
  tx.oncomplete=()=>resolve();
  tx.onabort=tx.onerror=()=>reject(tx.error||new Error('Não foi possível gravar no armazenamento local.'));
});
async function openDb(){
  if(!globalThis.indexedDB)throw new Error('O navegador não permite passar a gravação localmente.');
  const request=indexedDB.open(dbName,1);
  request.onupgradeneeded=()=>{
    if(!request.result.objectStoreNames.contains(storeName))request.result.createObjectStore(storeName,{keyPath:'token'});
  };
  return requestResult(request);
}
function removeExpired(store,now){
  const cursor=store.openCursor();
  cursor.onsuccess=()=>{
    const row=cursor.result;
    if(!row)return;
    if(!Number.isFinite(row.value?.expiresAt)||row.value.expiresAt<=now)row.delete();
    row.continue();
  };
}
async function removeToken(token){
  const db=await openDb();
  try{
    const tx=db.transaction(storeName,'readwrite'),done=settled(tx);
    tx.objectStore(storeName).delete(token);
    await done;
  }finally{db.close();}
}

export async function publishLabelTake(blob,{sessionKey,now=Date.now()}={}){
  if(!(blob instanceof Blob)||blob.size<44||blob.size>maxBytes||!wavMime.has(blob.type))throw new Error('Escolhe uma gravação WAV válida para passar à Mesa.');
  if(!sessionKeyShape.test(sessionKey??''))throw new Error('A sessão deixou de permitir abrir a Mesa.');
  const db=await openDb();
  const token=crypto.randomUUID(),fileName='studiosb6l-label.wav';
  try{
    const tx=db.transaction(storeName,'readwrite'),done=settled(tx);
    const store=tx.objectStore(storeName);
    removeExpired(store,now);
    store.add({token,createdAt:now,expiresAt:now+keepFor,blob,fileName,sessionKey});
    await done;
  } finally {db.close();}
  setTimeout(()=>{void removeToken(token).catch(()=>{});},keepFor);
  return '/estudio/stems/#som2030-take='+token;
}
