#!/usr/bin/env python3
"""Prevent retired editorial profiles and ad inventory from returning."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
for name in ('concertos/artistas','sitemap-artistas.xml','publicidade','advertising','ads.txt','assets/artist-showcase.json','scripts/build_artist_directory.py'):
    if (root/name).exists():
        raise SystemExit('Retired inventory present: '+name)
for name in ('sitemap.xml','robots.txt','index.html','catalogue.html'):
    text=(root/name).read_text(encoding='utf-8')
    if '/concertos/artistas/' in text or 'google-adsense-account' in text or 'adsbygoogle' in text:
        raise SystemExit('Retired reference present: '+name)
print('Retired artist directory and advertising inventory absent.')
