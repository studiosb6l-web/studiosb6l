#!/usr/bin/env python3
"""Verify public indexing policy without requiring excluded pages to be indexed."""
from html.parser import HTMLParser
from pathlib import Path
import urllib.request
import xml.etree.ElementTree as ET

BASE = "https://www.studiosb6l.com"
INDEXABLE = ("/", "/concertos/")
EXCLUDED = ("/concertos/artistas/",)


class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonicals = []
        self.robots = set()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "link" and "canonical" in attrs.get("rel", "").lower().split():
            self.canonicals.append(attrs.get("href", ""))
        if tag == "meta" and attrs.get("name", "").lower() == "robots":
            self.robots.update(v.strip() for v in attrs.get("content", "").lower().split(","))


def validate(url, html, excluded=False):
    metadata = Metadata()
    metadata.feed(html)
    noindex = bool(metadata.robots & {"noindex", "none"})
    if excluded:
        assert noindex, f"Excluded page must remain noindex: {url}"
        assert metadata.canonicals in ([], [url]), f"Unexpected canonical on {url}"
    else:
        assert metadata.canonicals == [url], f"Expected one matching canonical on {url}"
        assert not noindex, f"Unexpected noindex on {url}"
    return metadata


def main():
    loc_tag = "{http://www.sitemaps.org/schemas/sitemap/0.9}loc"
    urls = {node.text for node in ET.parse("sitemap.xml").iter(loc_tag)}
    for path in INDEXABLE + EXCLUDED:
        url = BASE + path
        if path in EXCLUDED:
            assert url not in urls, f"Excluded page must not be in sitemap: {url}"
        request = urllib.request.Request(url, headers={"User-Agent": "STUDIOSB6L-HealthCheck/1.0"})
        with urllib.request.urlopen(request, timeout=25) as response:
            assert response.status == 200 and response.geturl() == url, f"Unexpected response for {url}"
            metadata = validate(url, response.read(2_000_000).decode("utf-8", "replace"), path in EXCLUDED)
        print(f"{url}: canonical={metadata.canonicals}, robots={sorted(metadata.robots)}")


if __name__ == "__main__":
    main()
