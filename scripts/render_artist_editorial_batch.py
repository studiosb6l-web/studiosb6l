#!/usr/bin/env python3
"""Render factual artist profiles; only the named admissions may enter Search. Never enable ads."""
import argparse
from datetime import date, timedelta
from html import escape
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
BEGIN, END = '<!-- b6l-editorial-batch:start -->', '<!-- b6l-editorial-batch:end -->'
SEARCH_ADMITTED = frozenset({'rory-gallagher-q331922', 'kerry-ellis-q463608'})
ROOT_URL = 'https://www.studiosb6l.com/concertos/artistas/'
MONTHS = 'jan fev mar abr mai jun jul ago set out nov dez'.split()
SLUG = re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*-q[1-9][0-9]*')
PLACEHOLDER = re.compile(r'<section style="border-color:#d8bd85;text-align:center"><p class="tag">Em breve na STUDIOSB6L</p>.*?</section>', re.S)
PUBLISHED = re.compile(re.escape(BEGIN) + r'.*?' + re.escape(END), re.S)


def iso(value):
    if not isinstance(value, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', value):
        raise ValueError(f'Invalid calendar date: {value!r}')
    return date.fromisoformat(value)


def display_date(value):
    day = iso(value)
    return f'<time datetime="{day.isoformat()}">{day.day} {MONTHS[day.month-1]}. {day.year}</time>'


def text(value, maximum):
    if not isinstance(value, str) or not value.strip() or len(value) > maximum:
        raise ValueError(f'Empty or oversized text: {value!r}')
    return escape(value.strip())


def official_link(item):
    raw = item['url']
    url = urlsplit(raw)
    if (url.scheme != 'https' or not url.hostname or '.' not in url.hostname or
            url.username or url.password or url.port is not None or any(c.isspace() for c in raw)):
        raise ValueError(f'Expected an attributable HTTPS source: {raw!r}')
    return f'<a href="{escape(raw)}" rel="noopener noreferrer">{text(item["label"], 180)}</a>'


def render_section(record, as_of, names=None):
    names = names or {}
    verified = iso(record['verified'])
    if verified > as_of:
        raise ValueError('Review date is in the future')
    blocks = record['stories']
    if not 1 <= len(blocks) <= 6:
        raise ValueError('Between one and six focused stories are required')
    pieces = [BEGIN, '<section id="artist-editorial" aria-labelledby="artist-editorial-heading" lang="pt-PT">',
              '<p class="tag">Guia editorial STUDIOSB6L</p>',
              f'<h2 id="artist-editorial-heading">{text(record["headline"], 120)}</h2>',
              '<p>Ficha editorial independente, não oficial. Última verificação: ' + display_date(record['verified']) + '.</p>']
    for block in blocks:
        pieces.extend((f'<h3>{text(block["title"], 110)}</h3>',
                       f'<p>{text(block["summary"], 650)}</p>',
                       '<p>Fonte: ' + official_link(block['source']) + '.</p>'))
    for field, heading, max_items in [('news', 'Notícias verificadas', 5), ('events', 'Próximos concertos confirmados', 8)]:
        rows = record.get(field, [])
        if len(rows) > max_items:
            raise ValueError(f'Too many {field} entries')
        dated = []
        for row in rows:
            day = iso(row['date'])
            title = text(row['title'], 120)
            summary = text(row['summary'], 350)
            link = official_link(row['source'])
            if field == 'news' and day > verified:
                raise ValueError('News cannot be sourced from the future')
            cutoff = day if field == 'events' else day + timedelta(days=90)
            if cutoff >= as_of:
                dated.append((day, f'<li data-editorial-until="{cutoff.isoformat()}"><strong>{title}</strong> · {display_date(row["date"])}. {summary} {link}.</li>'))
        if dated:
            pieces.append(f'<div data-editorial-dated="{field}"><h3>{heading}</h3>')
            if field == 'events':
                pieces.append('<p>Confirma alterações, horários e disponibilidade na página oficial antes de viajar.</p>')
            pieces.extend(('<ul>' + ''.join(item for _, item in sorted(dated, reverse=(field == 'news'))) + '</ul>', '</div>'))
    if any('data-editorial-dated=' in part for part in pieces):
        pieces.append('<script defer src="/assets/artist-editorial-freshness.js?v=1"></script>')
    related = record.get('related', [])
    if len(related) > 4:
        raise ValueError('Too many related artist pages')
    links = []
    for slug in related:
        if not SLUG.fullmatch(slug):
            raise ValueError('Invalid related artist')
        links.append(f'<a href="/concertos/artistas/{slug}/">{text(names[slug], 140)}</a>')
    if record.get('events'):
        links.append('<a href="/concertos/">Agenda internacional de concertos</a>')
    links.append('<a href="/concertos/artistas/">Explorar mais fichas de artistas</a>')
    pieces.extend(('<nav aria-label="Continuar na STUDIOSB6L">' + ' · '.join(links) + '</nav>', '</section>', END))
    return '\n'.join(pieces)


def update(profile, slug, record, as_of, names=None):
    if not SLUG.fullmatch(slug):
        raise ValueError(f'Invalid artist identity: {slug!r}')
    canonical = f'<link rel="canonical" href="{ROOT_URL}{slug}/">'
    held = '<meta name="robots" content="noindex,follow">'
    indexable = '<meta name="robots" content="index,follow">'
    admitted = slug in SEARCH_ADMITTED
    robots = indexable if admitted else held
    accepted = (held, indexable) if admitted else (held,)
    if (canonical not in profile or sum(profile.count(option) for option in accepted) != 1
            or 'name="b6l-editorial-review" content="approved"' in profile):
        raise ValueError(f'{slug}: not a matching profile on publication hold')
    if f'<h1>{text(record["artist"], 140)}</h1>' not in profile:
        raise ValueError(f'{slug}: artist name does not match the existing profile')
    if admitted:
        hosts = {urlsplit(story['source']['url']).hostname for story in record['stories']}
        summary_words = sum(len(story['summary'].split()) for story in record['stories'])
        if len(hosts) < 2 or summary_words < 90:
            raise ValueError(f'{slug}: search admission requires substantial sourced editorial content')
    section = render_section(record, as_of, names)
    pattern = PUBLISHED if BEGIN in profile else PLACEHOLDER
    page, n = pattern.subn('', profile)
    if n != 1:
        raise ValueError(f'{slug}: expected one dedicated slot')
    marker = '<section id="verified-details">'
    if page.count(marker) != 1:
        raise ValueError(f'{slug}: expected one verified details section')
    page = page.replace(marker, section + marker, 1)
    # Remove the old empty cards, not the Wikidata/record discography cards or any unrelated site navigation.
    for field in ('news', 'events'):
        placeholder = re.compile(r'<section id="artist-' + field + r'">.*?</section>', re.S)
        existing = placeholder.search(page)
        if existing and any(marker in existing[0] for marker in ('Ainda não existem', 'Esta secção reunirá')):
            page = placeholder.sub('', page, count=1)
    page = page.replace('<a href="#artist-events">', '<a href="#artist-editorial">').replace('<a href="#artist-news">', '<a href="#artist-editorial">')
    title = text(record['title'], 120)
    description = text(record['description'], 200)
    for pattern, replacement in [
        (r'<title>[^<]+</title>', f'<title>{title} | STUDIOSB6L</title>'),
        (r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{description}">'),
        (r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{title} | STUDIOSB6L">'),
        (r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{description}">'),
    ]:
        page, n = re.subn(pattern, lambda _: replacement, page)
        if n != 1:
            raise ValueError(f'{slug}: unexpected profile metadata')
    if admitted:
        page = page.replace(held, indexable, 1)
    if robots not in page or canonical not in page:
        raise ValueError('Indexing and identity settings must be preserved')
    return page


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Only verify the generated pages')
    parser.add_argument('--as-of', help='ISO date for the editorial snapshot; default is latest verified source review')
    args = parser.parse_args()
    records = json.loads((ROOT / 'data/artist-editorial-batch.json').read_text(encoding='utf-8'))
    as_of = iso(args.as_of or max(record['verified'] for record in records.values()))
    names = {slug: record['artist'] for slug, record in records.items()}
    changes = []
    for slug, record in records.items():
        if not SLUG.fullmatch(slug):
            raise ValueError(f'Invalid artist identity: {slug!r}')
        path = ROOT / 'concertos' / 'artistas' / slug / 'index.html'
        prior = path.read_text(encoding='utf-8')
        current = update(prior, slug, record, as_of, names)
        if current != prior:
            changes.append((path, current))
    if args.check and changes:
        raise SystemExit('Regenerate these maintained profiles: ' + ', '.join(p.parent.name for p, _ in changes))
    for path, current in changes:
        path.write_text(current, encoding='utf-8')
    print(f'{len(records)} reviewed source records; {len(changes)} rendered changes; exact search allowlist enforced; advertising untouched.')


if __name__ == '__main__':
    main()
