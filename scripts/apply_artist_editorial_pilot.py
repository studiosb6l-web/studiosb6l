#!/usr/bin/env python3
"""Render three curated public profile sections without changing index or ad eligibility."""
import argparse
import html
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
PILOT = ('ana-free-q6367', 'frances-ruffelle-q466934', 'joan-almedilla-q539331')
BEGIN = '<!-- b6l-editorial-pilot:start -->'
END = '<!-- b6l-editorial-pilot:end -->'
PLACEHOLDER = re.compile(r'<section style="border-color:#d8bd85;text-align:center"><p class="tag">Em breve na STUDIOSB6L</p>.*?</section>', re.S)
PUBLISHED_SECTION = re.compile(re.escape(BEGIN) + r'.*?' + re.escape(END), re.S)


def render(current, record, records):
    esc = html.escape
    if '<meta name="robots" content="noindex,follow">' not in current or 'name="b6l-editorial-review" content="approved"' in current:
        raise ValueError('Pilot profile must stay under separate editorial publication hold')
    sources = record['sources']
    if not 2 <= len(sources) <= 6 or not 1 <= len(record['paragraphs']) <= 3:
        raise ValueError('Pilot section is not bounded')
    for s in sources:
        url = urlsplit(s['url'])
        if url.scheme != 'https' or not url.netloc or url.username or url.password or not s['label'].strip():
            raise ValueError('Invalid editorial source')
    related = record.get('related')
    if related is not None and (related not in PILOT or records[related]['artist'] == record['artist']):
        raise ValueError('Invalid related artist')
    section = BEGIN + '<section id="artist-editorial" aria-labelledby="artist-editorial-heading">'
    section += '<p class="tag">Guia editorial STUDIOSB6L</p><h2 id="artist-editorial-heading">' + esc(record['headline']) + '</h2>'
    section += ''.join('<p>' + esc(text) + '</p>' for text in record['paragraphs'])
    section += '<h3>Fontes consultadas</h3><ul>' + ''.join('<li>' + esc(source['label']) + '</li>' for source in sources) + '</ul>'
    if related:
        section += '<p>Continua a explorar: <a href="/concertos/artistas/' + related + '/">' + esc(records[related]['artist']) + '</a>.</p>'
    section += '</section>' + END
    pattern = PUBLISHED_SECTION if BEGIN in current else PLACEHOLDER
    current, changes = pattern.subn(lambda _: section, current)
    if changes != 1:
        raise ValueError('Expected exactly one editorial slot')
    current, nt = re.subn(r'<title>[^<]+</title>', lambda _: '<title>' + esc(record['title']) + ' | STUDIOSB6L</title>', current)
    current, nd = re.subn(r'<meta name="description" content="[^"]*">', lambda _: '<meta name="description" content="' + esc(record['description']) + '">', current)
    if (nt, nd) != (1, 1):
        raise ValueError('Unexpected metadata shape')
    return current


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    records = json.loads((ROOT / 'data/artist-editorial-pilot.json').read_text(encoding='utf-8'))
    if set(records) != set(PILOT):
        raise ValueError('Unreviewed profile outside the three-profile pilot')
    for slug in PILOT:
        path = ROOT / 'concertos' / 'artistas' / slug / 'index.html'
        current = path.read_text(encoding='utf-8')
        # The three hand-reviewed long-form profiles now own their HTML.
        if '<meta name="b6l-artist-editorial" content="original-profile">' in current:
            if ('<meta name="robots" content="index,follow">' not in current
                    or 'name="b6l-editorial-review" content="approved"' in current
                    or 'adsbygoogle' in current):
                raise ValueError('Unexpected search or advertising settings on original profile')
            continue
        updated = render(current, records[slug], records)
        if current == updated:
            continue
        if args.check:
            raise SystemExit(slug + ': run the editorial renderer and review the diff')
        path.write_text(updated, encoding='utf-8')
    print(f'{len(PILOT)} bounded static editorial profiles; indexing and advertising settings unchanged')


if __name__ == '__main__':
    main()
