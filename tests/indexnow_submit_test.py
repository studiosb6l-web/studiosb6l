import importlib.util, tempfile, unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('indexnow',Path(__file__).resolve().parents[1]/'scripts/indexnow_submit.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
class Policy(unittest.TestCase):
 def test_noindex_and_noncanonical_pages_are_not_submitted(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d)
   for name,html in {'index.html':'<link rel="canonical" href="https://www.studiosb6l.com/">','hidden.html':'<meta name="robots" content="noindex,follow">','alias.html':'<link rel="canonical" href="https://www.studiosb6l.com/real/">','en.html':'<meta name="robots" content="index,follow">'}.items(): root.joinpath(name).write_text(html)
   self.assertEqual(module.changed_urls(['index.html','hidden.html','alias.html','en.html','en.html'],root),[module.BASE+'/',module.BASE+'/en.html'])
 def test_internal_opportunity_urls_are_canonical_and_paths_cannot_escape(self):
  with tempfile.TemporaryDirectory() as d:
   self.assertEqual(module.changed_urls(['oportunidades/index.html','../private.html','scripts/internal.html','sitemap.xml'],Path(d)),[module.BASE+'/oportunidades/'])
