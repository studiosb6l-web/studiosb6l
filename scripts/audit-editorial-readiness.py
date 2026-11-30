#!/usr/bin/env python3
"""Read-only inventory check. Never fetches pages, ads, or external sources.
Passing checks protect unfinished inventory; they do not certify editorial value,
Google approval, CMP certification, provenance or legal compliance.
"""
import json
from pathlib import Path
from html.parser import HTMLParser
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.meta = {}; self.title = ''; self.in_title = False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'meta': self.meta[a.get('name', '').lower()] = a.get('content', '')
        if tag == 'title': self.in_title = True
    def handle_endtag(self, tag):
        if tag == 'title': self.in_title = False
    def handle_data(self, data):
        if self.in_title: self.title += data

unfinished = []; violations = []; missing_titles = []; titles = {}; total = 0
for path in ROOT.rglob('*.html'):
    if any(p in {'.git', 'node_modules', '.wrangler'} for p in path.parts): continue
    text = path.read_text(encoding='utf-8', errors='replace')
    page = Page(); page.feed(text); total += 1
    rel = path.relative_to(ROOT).as_posix()
    if not page.title.strip(): missing_titles.append(rel)
    else: titles.setdefault(page.title.strip(), []).append(rel)
    if 'Ainda não existem publicações editoriais confirmadas nesta ficha.' in text:
        unfinished.append(rel)
        if 'noindex' not in page.meta.get('robots', '').lower(): violations.append(rel + ': unfinished profile is indexable')
        if page.meta.get('b6l-editorial-review') == 'approved': violations.append(rel + ': unfinished profile marked approved')
        if 'src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js' in text: violations.append(rel + ': direct ad loader')
# Historical artist sitemap must not offer unfinished pages for indexing.
for node in ET.parse(ROOT / 'sitemap-artistas.xml').getroot().iter():
    if node.tag.endswith('}loc'):
        rel = (node.text or '').removeprefix('https://www.studiosb6l.com/').rstrip('/') + '/index.html'
        if rel in unfinished: violations.append(rel + ': unfinished profile in sitemap')
config = json.loads((ROOT / 'assets/profile-advertising.json').read_text())
report = {'scope': 'Local source inventory, not live functional or editorial acceptance',
          'html_pages': total, 'unfinished_profiles': len(unfinished),
          'missing_titles': missing_titles,
          'duplicate_title_groups': [v for v in titles.values() if len(v) > 1],
          'advertising_configuration': config, 'policy_violations': violations,
          'review_ready': False,
          'external_checks_required': ['Original editorial review', 'Live registration and profile workflows', 'Google certified CMP setup', 'Search Console account audit', 'Official AdSense review', 'Authorized reporting API and invalid traffic data']}
print(json.dumps(report, ensure_ascii=False, indent=2))
raise SystemExit(bool(violations))
