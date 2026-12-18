(() => {
  const match=location.pathname.match(/^\/(ja|zh|ar|ru|uk)\.html$/);
  if(!match)return;
  const aliases={works:'selected-works',cinema:'industry',sacred:'sacred-music',festivals:'founder',rights:'rights-register'};
  const url=new URL(location.href);
  url.pathname='/';
  url.searchParams.set('lang',match[1]);
  const key=url.hash.slice(1);
  if(Object.prototype.hasOwnProperty.call(aliases,key))url.hash=aliases[key];
  location.replace(url.href);
})();
