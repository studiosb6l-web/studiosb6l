#!/usr/bin/env python3
"""Refresh the second, manually verified public band batch without admitting it to Search."""
import argparse
import json
from pathlib import Path
from render_artist_editorial_batch import iso, update

ROOT = Path(__file__).resolve().parents[1]
# This second batch is deliberately separate from Search admission to keep both scopes auditable.
REVIEWED = frozenset({
    'captain-jack-q612362', 'average-white-band-q583556', 'hb-q176402',
    'zagar-q838647', 'bohse-onkelz-q163783', 'dressy-bessy-q594374',
    'ng-la-banda-q467532', 'can-q170132', 'klee-q455247', 'we-are-scientists-q388213',
})
HELD = '<meta name="robots" content="noindex,follow">'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Verify committed HTML rather than writing it')
    args = parser.parse_args()
    records = json.loads((ROOT / 'data/artist-editorial-bands.json').read_text(encoding='utf-8'))
    if set(records) != REVIEWED:
        raise ValueError('Band list differs from the specifically reviewed second batch')
    snapshot = iso(max(record['verified'] for record in records.values()))
    names = {slug: record['artist'] for slug, record in records.items()}
    bulk_sitemap = (ROOT / 'sitemap-artistas.xml').read_text(encoding='utf-8')
    main_sitemap = (ROOT / 'sitemap.xml').read_text(encoding='utf-8')
    changes = []
    for slug, record in records.items():
        path = ROOT / 'concertos' / 'artistas' / slug / 'index.html'
        prior = path.read_text(encoding='utf-8')
        current = update(prior, slug, record, snapshot, names)
        if (HELD not in current or 'adsbygoogle' in current or
                f'/concertos/artistas/{slug}/</loc>' in bulk_sitemap or
                f'/concertos/artistas/{slug}/</loc>' in main_sitemap):
            raise ValueError(f'{slug}: band batch needs separate Search/advertising review')
        if prior != current:
            changes.append((path, current))
    if args.check and changes:
        raise SystemExit('Regenerate these maintained band profiles: ' + ', '.join(p.parent.name for p, _ in changes))
    for path, current in changes:
        path.write_text(current, encoding='utf-8')
    print(f'{len(records)} independently verified band profiles; {len(changes)} rendered changes; index and ads held')


if __name__ == '__main__':
    main()
