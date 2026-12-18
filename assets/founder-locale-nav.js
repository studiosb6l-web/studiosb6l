(() => {
  const links = [...document.querySelectorAll('nav.language-nav a[hreflang]')];
  const anchorIds = new Set([
    'artist-name', 'biography', 'bio-title', 'start-listening', 'start-listening-title',
    'film-festival-submissions', 'festival-heading', 'festival-capri', 'festival-hollywood',
    'festival-barcelona', 'festival-bristol', 'keep-exploring', 'interview', 'history',
    'b6l-world-title', 'connects-title', 'supporters-entry', 'barcelona-after-dark',
    'barcelona-film-title', 'contact'
  ]);
  const original = links.map(link => new URL(link.href));
  function sync() {
    const id = location.hash.slice(1);
    links.forEach((link, index) => {
      const url = new URL(original[index]);
      if (anchorIds.has(id) && document.getElementById(id)) url.hash = id;
      link.href = url.href;
    });
  }
  window.addEventListener('hashchange', sync);
  sync();
})();
