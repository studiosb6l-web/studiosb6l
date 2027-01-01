#!/usr/bin/env python3
"""Read-only public SEO audit; retired inventory must not be reintroduced."""
import json
import xml.etree.ElementTree as ET
from pathlib import Path
BASE = "https://www.studiosb6l.com/"
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
root = ET.parse("sitemap.xml").getroot()
urls = [n.text.strip() for n in root.findall("s:url/s:loc", NS) if n.text]
duplicates = len(urls) - len(set(urls))
offsite = [u for u in urls if not u.startswith(BASE)]
retired = [u for u in urls if any(p in u for p in ("/concertos/artistas/", "/publicidade/", "/advertising/"))]
results = {"sitemap.xml": {"urls": len(urls), "duplicates": duplicates, "offsite": len(offsite)},
           "retired_urls": len(retired), "artist_sitemap_present": Path("sitemap-artistas.xml").exists()}
print(json.dumps(results, indent=2, ensure_ascii=False))
assert urls and not duplicates and not offsite and not retired
assert not results["artist_sitemap_present"], "Retired artist sitemap present"
