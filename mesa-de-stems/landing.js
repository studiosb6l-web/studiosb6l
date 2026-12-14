(() => {
 const by=id=>document.getElementById(id);
 const here=new URL(location.href);
 const legacy=here.searchParams.get('lang')?.toLowerCase().split(/[-_]/)[0];
 // Old bookmarks with ?lang= continue to work. Move only known campaign fields.
 const languages=new Set(["en","pt","es","fr","de","ja","zh","ar","ru","uk"]);
 if(here.pathname==='/mesa-de-stems/' && legacy && legacy!=='en' && languages.has(legacy)){
  const target=new URL('/'+legacy+'/mesa-de-stems/', location.origin);
  const knownSource=new Map([['whatsapp','messaging'],['youtube','video'],['tiktok','social'],['facebook','social'],['instagram','social'],['newsletter','email']]);
  const source=here.searchParams.get('utm_source');
  if(['utm_source','utm_medium','utm_campaign'].every(k=>here.searchParams.getAll(k).length===1) && knownSource.get(source)===here.searchParams.get('utm_medium') && here.searchParams.get('utm_campaign')==='mesa_teste_gratuito'){
    target.search=new URLSearchParams({utm_source:source,utm_medium:knownSource.get(source),utm_campaign:'mesa_teste_gratuito'});
  }
  location.replace(target.href);return;
 }
 if(here.searchParams.has('lang')){
  here.searchParams.delete('lang');
  history.replaceState(history.state,'',here.href);
 }
 by('launchReview').addEventListener('click',()=>{
  const preview=by('public-stems-structure');preview?.focus({preventScroll:true});preview?.scrollIntoView({block:'start'});
 });
 by('launchSeparate').addEventListener('click',()=>by('accessDialog').showModal());
})();
