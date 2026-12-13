#!/usr/bin/env python3
"""Regression tests for the public crawl audit; no network calls."""
import io
import json
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError

from scripts import seo_health as audit


class SeoHealthTest(unittest.TestCase):
    def test_sitemap_above_old_capacity_is_fully_audited(self):
        urls = [f'{audit.BASE}/test-{number}/' for number in range(274)]
        sitemap = '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ''.join(
            f'<url><loc>{url}</loc></url>' for url in urls) + '</urlset>'

        def fake_fetch(url):
            if url.endswith('/sitemap.xml'):
                return 200, url, sitemap
            if url.endswith('/robots.txt'):
                return 200, url, f'Sitemap: {audit.BASE}/sitemap.xml'
            return 200, url, f'<title>Public</title><link rel="canonical" href="{url}">'

        with patch.object(audit, 'fetch', side_effect=fake_fetch), \
                patch.object(Path, 'read_text', return_value='[{"slug":"fixture"}]'), \
                patch.object(Path, 'write_text') as write, redirect_stdout(io.StringIO()):
            audit.main()
        report = json.loads(write.call_args.args[0])
        inspected = {row['check'][5:] for row in report['checks'] if row['check'].startswith('HTTP ')}
        self.assertEqual(inspected, set(urls))
        self.assertEqual(report['passed'], report['total'])

    def test_recovers_from_a_transient_503(self):
        url = f'{audit.BASE}/public/'
        response = io.BytesIO(b'page')
        response.status = 200
        response.geturl = lambda: url
        with patch.object(audit.urllib.request, 'urlopen', side_effect=[
                HTTPError(url, 503, 'temporary', None, None), response]) as request, \
                patch.object(audit.time, 'sleep'), redirect_stdout(io.StringIO()) as output:
            self.assertEqual(audit.fetch(url), (200, url, 'page'))
        self.assertEqual(request.call_count, 2)
        self.assertIn('Transient HTTP 503', output.getvalue())

    def test_persistent_503_remains_a_failure(self):
        url = f'{audit.BASE}/public/'
        with patch.object(audit.urllib.request, 'urlopen', side_effect=[
                HTTPError(url, 503, 'unavailable', None, None) for _ in range(3)]) as request, \
                patch.object(audit.time, 'sleep'), redirect_stdout(io.StringIO()):
            with self.assertRaises(HTTPError) as raised:
                audit.fetch(url)
        self.assertEqual(request.call_count, 3)
        self.assertEqual(raised.exception.code, 503)

    def test_client_error_is_not_retried(self):
        url = f'{audit.BASE}/missing/'
        with patch.object(audit.urllib.request, 'urlopen',
                          side_effect=HTTPError(url, 404, 'missing', None, None)) as request:
            with self.assertRaises(HTTPError):
                audit.fetch(url)
        request.assert_called_once()


if __name__ == '__main__':
    unittest.main()
