
import importlib.util
import pathlib
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts/audit_key_public_routes_v1.py"
spec = importlib.util.spec_from_file_location("public_route_audit", SCRIPT)
audit = importlib.util.module_from_spec(spec)
assert spec.loader
spec.loader.exec_module(audit)
TARGET = "/gnk-aktual/novosti/"
LOCAL = audit.LOCAL_BASE
LIVE = audit.LIVE_BASE


def document(route="/", links=(), robots="index,follow"):
    metas = {"description":"desc", "robots":robots, "twitter:card":"summary", "og:title":"test",
             "og:description":"desc", "og:url":LIVE+route, "og:image":LIVE+"/image.jpg"}
    meta = "".join(f'<meta name="{key}" content="{value}">' for key,value in metas.items())
    anchors = "".join(f'<a href="{href}">Article</a>' for href in links)
    return (f'<html><head><title>Fixture</title>{meta}<link rel="canonical" href="{LIVE+route}">'
            '<script type="application/ld+json">{}</script></head><body><h1>Novosti</h1>'
            f'{anchors}</body></html>')


class CrossWorkerLinkTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.t = pathlib.Path(self.temp.name)
        for file in ("tests/test-internal-links-v1.mjs", "tests/fixtures/cross-worker-public-links-v1.json"):
            (self.t/file).parent.mkdir(parents=True,exist_ok=True)
            (self.t/file).write_bytes((ROOT/file).read_bytes())
        self.portal = self.t / "apps/portal"
        self.portal.mkdir(parents=True)
        self.addCleanup(self.temp.cleanup)

    def write(self, route, links=()):
        folder = self.portal / route[1:]
        folder.mkdir(parents=True,exist_ok=True)
        (folder/"index.html").write_text(document(route, links))

    def local_pair(self, source, href, expected_failure, add_target=False):
        self.write(source,[href])
        if add_target:
            self.write(TARGET)
        proc = subprocess.run(["node", str(self.t/"tests/test-internal-links-v1.mjs")],
                              capture_output=True,text=True,check=False)
        self.assertEqual(proc.returncode,int(expected_failure),proc.stdout+proc.stderr)
        requested = []
        def request(url, **options):
            if url == LOCAL + source:
                return 200, document(source,[href]), {"content-type":"text/html"}
            requested.append(url)
            if add_target and url == LOCAL + TARGET:
                return 200, document(TARGET), {"content-type":"text/html"}
            raise RuntimeError("fixture 404")
        with patch.object(audit,"PORTAL",self.portal), patch.object(audit,"request",request):
            result = audit.validate_page(LOCAL,source,check_internal_links=True)
        self.assertEqual(bool(result["errors"]),expected_failure,result)
        if add_target:
            self.assertIn(LOCAL+TARGET, requested)

    def test_exact_owned_path_from_all_five_public_sources(self):
        sources = ("/", "/gnk-aktual/", "/en/", "/en/gnk-aktual/", "/en/aktual-media/")
        self.assertEqual(set(audit.CROSS_WORKER_LINKS[TARGET]), set(sources))
        for source in sources:
            with self.subTest(source=source):
                self.local_pair(source, TARGET, False)

    def test_local_copy_if_present_is_not_exempt_from_local_http_probe(self):
        self.local_pair("/", TARGET, False, add_target=True)

    def test_typos_suffixes_aliases_and_ordinary_missing_links_still_fail(self):
        for href in (TARGET.rstrip("/"), TARGET+"missing/", TARGET+"?unexpected=1",
                     TARGET+"#unknown", "/gnk-aktual/novost/", "/ordinary-missing/"):
            with self.subTest(href=href):
                self.local_pair("/",href,True)

    def test_other_source_pages_cannot_claim_the_exception(self):
        self.local_pair("/other/",TARGET,True)

    def test_live_target_requires_exact_route_html_self_canonical_and_indexability(self):
        def run(status, body, headers=None, error=None):
            def request(url, **opts):
                self.assertEqual(url,LIVE+TARGET)
                self.assertIs(opts.get("exact_url"),True)
                if error:
                    raise RuntimeError(error)
                return status, body, headers or {"content-type":"text/html"}
            with patch.object(audit,"request",request):
                return audit.validate_cross_worker_targets(LIVE)[0]["errors"]
        self.assertEqual(run(200,document(TARGET)),[])
        self.assertTrue(run(404,document(TARGET)))
        self.assertTrue(run(200,document("/wrong/")))
        self.assertTrue(run(200,document(TARGET,robots="noindex,follow")))
        self.assertTrue(run(200,document(TARGET),{"content-type":"text/html","x-robots-tag":"noindex"}))
        self.assertTrue(run(200,document(TARGET),error="expected exact URL; redirected"))


if __name__ == "__main__":
    unittest.main()
