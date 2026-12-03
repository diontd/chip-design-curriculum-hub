"""Security, concurrency, and API tests for start-hub.py."""

from __future__ import annotations

import json
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
hub = __import__("start-hub")


class HubServerTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.curricula_dir = Path(self.tmp.name) / "curricula"
        self.slug_dir = self.curricula_dir / "demo-chip"
        self.slug_dir.mkdir(parents=True)
        (self.curricula_dir / "manifest.json").write_text(
            json.dumps({"curricula": [{"slug": "demo-chip", "title": "Demo", "domain": "ASIC", "node_count": 1, "estimated_hours": 1, "path": "curricula/demo-chip/curriculum.json"}]}),
            encoding="utf-8",
        )
        (self.slug_dir / "curriculum.json").write_text(
            json.dumps({"slug": "demo-chip", "nodes": [{"id": "M01"}]}),
            encoding="utf-8",
        )
        self.orig_curricula_dir = hub.CURRICULA_DIR
        hub.CURRICULA_DIR = self.curricula_dir
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), hub.HubHandler)
        self.port = self.server.server_address[1]
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self) -> None:
        self.server.shutdown()
        self.server.server_close()
        hub.CURRICULA_DIR = self.orig_curricula_dir
        self.tmp.cleanup()

    def _url(self, path: str) -> str:
        return f"http://127.0.0.1:{self.port}{path}"

    def test_security_headers_on_index_and_api(self) -> None:
        for path in ("/", "/api/manifest"):
            with urllib.request.urlopen(self._url(path), timeout=5) as resp:
                self.assertEqual(resp.status, 200)
                self.assertEqual(resp.headers.get("X-Content-Type-Options"), "nosniff")
                self.assertEqual(resp.headers.get("X-Frame-Options"), "DENY")
                self.assertEqual(resp.headers.get("Referrer-Policy"), "no-referrer")
                csp = resp.headers.get("Content-Security-Policy", "")
                self.assertIn("default-src 'self'", csp)
                self.assertIn("frame-ancestors 'none'", csp)

    def test_path_traversal_blocked(self) -> None:
        for bad in ("/../../etc/passwd", "/curricula/../start-hub.py"):
            with self.assertRaises(urllib.error.HTTPError) as ctx:
                urllib.request.urlopen(self._url(bad), timeout=5)
            self.assertEqual(ctx.exception.code, 404)

    def test_cross_origin_post_rejected(self) -> None:
        req = urllib.request.Request(
            self._url("/api/progress"),
            data=json.dumps({"slug": "demo-chip", "completed_drills": ["M01-D1"]}).encode("utf-8"),
            headers={"Content-Type": "application/json", "Origin": "https://evil.example"},
            method="POST",
        )
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            urllib.request.urlopen(req, timeout=5)
        self.assertEqual(ctx.exception.code, 403)

    def test_non_json_content_type_rejected(self) -> None:
        req = urllib.request.Request(
            self._url("/api/progress"),
            data=b"slug=demo-chip",
            headers={"Content-Type": "application/x-www-form-urlencoded", "Origin": f"http://127.0.0.1:{self.port}"},
            method="POST",
        )
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            urllib.request.urlopen(req, timeout=5)
        self.assertEqual(ctx.exception.code, 415)

    def test_concurrent_progress_writes_are_atomic(self) -> None:
        errors: list[Exception] = []

        def worker(i: int) -> None:
            try:
                payload = {"slug": "demo-chip", "completed_drills": [f"M01-D{i}"], "completed_gates": ["M01-G1"], "active_node_id": "M01"}
                req = urllib.request.Request(
                    self._url("/api/progress"),
                    data=json.dumps(payload).encode("utf-8"),
                    headers={"Content-Type": "application/json", "Origin": f"http://127.0.0.1:{self.port}"},
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=5) as resp:
                    self.assertEqual(resp.status, 200)
            except Exception as exc:  # noqa: BLE001
                errors.append(exc)

        threads = [threading.Thread(target=worker, args=(i,)) for i in range(1, 11)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()

        self.assertEqual(errors, [])
        saved = json.loads((self.slug_dir / "progress.json").read_text(encoding="utf-8"))
        self.assertEqual(saved["slug"], "demo-chip")
        self.assertEqual(saved["completed_gates"], ["M01-G1"])
        tmp_files = list(self.slug_dir.glob(".*.tmp"))
        self.assertEqual(tmp_files, [])

    def test_malformed_json_does_not_leak_paths(self) -> None:
        (self.slug_dir / "curriculum.json").write_text("{broken", encoding="utf-8")
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            urllib.request.urlopen(self._url("/api/curriculum?slug=demo-chip"), timeout=5)
        self.assertEqual(ctx.exception.code, 500)
        body = json.loads(ctx.exception.read().decode("utf-8"))
        self.assertEqual(body, {"error": "Failed to read curriculum data"})


if __name__ == "__main__":
    unittest.main()
