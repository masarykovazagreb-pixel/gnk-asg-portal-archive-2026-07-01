#!/usr/bin/env python3
"""Regression: audit samples are bounded, exact and never change gate counts."""
import contextlib
import io
import json
import pathlib
import tempfile
import unittest
from unittest.mock import patch

import audit_portal


class IssuePathSamplesTest(unittest.TestCase):
    def test_sample_evidence_preserves_counts_and_skips_noindex(self):
        with tempfile.TemporaryDirectory() as td:
            root = pathlib.Path(td)
            portal = root / "portal"
            portal.mkdir()
            for i in reversed(range(45)):
                page = portal / f"post-{i:02}"
                page.mkdir()
                (page / "index.html").write_text(
                    '<html><head><meta name="description" content="' + "x" * 180 +
                    '"></head><body><a href="/aktual/">Aktual</a></body></html>', encoding="utf-8")
            for name, html in [
                ("valid", "<html><body>Nermin Sefić GNK ASG AKTUAL MEDIA GNK DINAMO Ltd #NerminSefić</body></html>"),
                ("excluded", '<meta name="robots" content="noindex"><body>excluded</body>'),
            ]:
                page = portal / name
                page.mkdir()
                (page / "index.html").write_text(html, encoding="utf-8")
            out = root / "reports" / "audit.json"
            with patch.object(audit_portal, "PORTAL", str(portal)), patch.object(audit_portal, "OUT", str(out)):
                with contextlib.redirect_stdout(io.StringIO()):
                    self.assertEqual(audit_portal.main(), 0)
            report = json.loads(out.read_text(encoding="utf-8"))
            self.assertEqual(report["indexable_pages"], 46)
            self.assertEqual(report["pages_with_owner_hashtags"], 1)
            self.assertEqual(report["broken_internal_links"], 45)
            self.assertEqual(report["meta_description"]["long"], 45)
            self.assertEqual(report["missing_entity"], {key: 45 for key in audit_portal.ENTITIES})
            self.assertEqual(report["issue_path_sample_limit"], 40)
            paths = [f"post-{i:02}/index.html" for i in range(40)]
            samples = report["issue_path_samples"]
            for key in [*("missing_entity:" + key for key in audit_portal.ENTITIES),
                        "missing_owner_hashtag", "long_meta_description"]:
                self.assertEqual(samples[key], paths)
            self.assertEqual(samples["broken_internal_href"], [{"path": p, "href": "/aktual/"} for p in paths])
            self.assertEqual(len(samples), 7)


if __name__ == "__main__":
    unittest.main()
