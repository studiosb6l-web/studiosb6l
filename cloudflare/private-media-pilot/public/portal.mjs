const quota=document.getElementById('quota');
fetch('/ensaio/api',{credentials:'same-origin',cache:'no-store'}).then(async response=>{
 if(response.status===403) throw new Error('A sessão terminou. Volta a entrar no ensaio.');
 const data=await response.json();
 if(!response.ok||!data.ok) throw new Error('Não foi possível consultar o saldo do ensaio.');
 quota.textContent=data.remaining+' de 10 utilizações disponíveis';
}).catch(error=>{quota.textContent=error.message;});
