(() => {
  for (const section of document.querySelectorAll('[data-work-share]')) {
    const link = section.querySelector('[data-work-link]');
    const status = section.querySelector('[role="status"]');
    const manual = section.querySelector('details');
    if (!link || !status || !manual) continue;
    const locale = window.b6lEditorialWorkCopy?.say;
    const pt = document.documentElement.lang === 'pt';
    const copy = async (label) => {
      try {
        await navigator.clipboard.writeText(link.value);
        status.textContent = locale ? locale(label ? 'copiedFor' : 'copied', label) : label
          ? (pt ? 'Ligação copiada para partilhar no ' : 'Link copied to share on ') + label + '.'
          : (pt ? 'Ligação copiada.' : 'Link copied.');
      } catch {
        manual.open = true;
        link.focus();
        link.select();
        status.textContent = locale ? locale('manual') : pt ? 'A ligação está selecionada. Copia-a manualmente.' : 'The link is selected. Copy it manually.';
      }
    };
    for (const button of section.querySelectorAll('[data-copy]')) {
      button.hidden = false;
      button.addEventListener('click', () => copy(button.dataset.copy));
    }
    const native = section.querySelector('[data-native-share]');
    if (native && (typeof navigator.share === 'function' || native.hasAttribute('data-allow-copy-fallback'))) {
      native.hidden = false;
      native.addEventListener('click', async () => {
        if (typeof navigator.share !== 'function') return copy('');
        try {
          await navigator.share({ title: document.title, url: link.value });
        } catch (error) {
          if (error?.name !== 'AbortError') await copy('');
        }
      });
    }
  }
})();
