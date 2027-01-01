import importlib.util
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("public_metadata", Path(__file__).parents[1] / "scripts/check-public-metadata.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
URL = "https://www.studiosb6l.com/example/"
CANONICAL = f'<link rel="canonical" href="{URL}">'


class PublicMetadataTest(unittest.TestCase):
    def test_indexable_requires_exactly_one_matching_canonical(self):
        module.validate(URL, CANONICAL + '<meta name="robots" content="index,follow">')
        for html in ("", CANONICAL * 2, CANONICAL + '<meta name="robots" content="noindex,follow">'):
            with self.assertRaises(AssertionError):
                module.validate(URL, html)

    def test_excluded_pages_stay_excluded(self):
        noindex = '<meta name="robots" content="noindex,follow">'
        module.validate(URL, noindex, excluded=True)
        module.validate(URL, noindex + CANONICAL, excluded=True)
        for html in ("", CANONICAL, noindex + CANONICAL * 2):
            with self.assertRaises(AssertionError):
                module.validate(URL, html, excluded=True)


if __name__ == "__main__":
    unittest.main()
