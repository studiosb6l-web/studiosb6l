// Time-sensitive entries use a conservative UTC date and expire without a new deploy.
(() => {
  const today = new Date().toISOString().slice(0, 10);
  document.querySelectorAll('#artist-editorial [data-editorial-dated]').forEach(block => {
    block.querySelectorAll('[data-editorial-until]').forEach(item => {
      if (item.dataset.editorialUntil < today) item.remove();
    });
    if (!block.querySelector('[data-editorial-until]')) block.remove();
  });
})();
