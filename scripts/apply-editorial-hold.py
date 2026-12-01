#!/usr/bin/env python3
"""Idempotently exclude unfinished template profiles from search and ad inventory.
Does not delete profiles, modify identities, fetch sources or request ads.
"""
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
changed = 0
for path in (ROOT / 'concertos/artistas').glob('*/index.html'):
    text = path.read_text(encoding='utf-8')
    if 'Ainda não existem publicações editoriais confirmadas nesta ficha.' not in text:
        continue
    updated = text.replace('content="index,follow,max-image-preview:large"', 'content="noindex,follow"')
    if updated != text:
        path.write_text(updated, encoding='utf-8'); changed += 1
(ROOT / 'sitemap-artistas.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n', encoding='utf-8')
print(f'Unfinished profiles placed on editorial hold: {changed}')
