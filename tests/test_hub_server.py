"""Security, concurrency, and API tests for start-hub.py."""

from __future__ import annotations

import json
import os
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

    def test_oauth_multiuser_sqlite_isolation_and_logout(self) -> None:
        orig_id = os.environ.get("GITHUB_CLIENT_ID")
        orig_sec = os.environ.get("GITHUB_CLIENT_SECRET")
        orig_db = hub.DB_INSTANCE
        db_path = Path(self.tmp.name) / "test_hub.db"
        hub.DB_INSTANCE = hub.HubDatabase(db_path)
        os.environ["GITHUB_CLIENT_ID"] = "test-id"
        os.environ["GITHUB_CLIENT_SECRET"] = "test-secret"
        try:
            # Guest can read status & browse, but POST /api/progress requires auth (401)
            with urllib.request.urlopen(self._url("/auth/status"), timeout=5) as resp:
                status_data = json.loads(resp.read().decode("utf-8"))
                self.assertTrue(status_data["auth_enabled"])
                self.assertEqual(status_data["providers"], ["github"])
                self.assertIsNone(status_data["user"])

            req_unauth = urllib.request.Request(
                self._url("/api/progress"),
                data=json.dumps({"slug": "demo-chip", "completed_drills": ["M01-D1"]}).encode("utf-8"),
                headers={"Content-Type": "application/json", "Origin": f"http://127.0.0.1:{self.port}"},
                method="POST",
            )
            with self.assertRaises(urllib.error.HTTPError) as ctx:
                urllib.request.urlopen(req_unauth, timeout=5)
            self.assertEqual(ctx.exception.code, 401)

            # Create two distinct users and verify isolated SQLite progress
            u1 = hub.DB_INSTANCE.upsert_user("github", "101", "alice")
            u2 = hub.DB_INSTANCE.upsert_user("github", "202", "bob")
            sid1 = hub.DB_INSTANCE.create_session(u1["id"])
            sid2 = hub.DB_INSTANCE.create_session(u2["id"])

            req1 = urllib.request.Request(
                self._url("/api/progress"),
                data=json.dumps({"slug": "demo-chip", "completed_drills": ["M01-D1"], "completed_gates": ["M01-G1"]}).encode("utf-8"),
                headers={"Content-Type": "application/json", "Cookie": f"hub_session={sid1}", "Origin": f"http://127.0.0.1:{self.port}"},
                method="POST",
            )
            with urllib.request.urlopen(req1, timeout=5) as resp:
                self.assertEqual(resp.status, 200)

            req2_get = urllib.request.Request(self._url("/api/progress?slug=demo-chip"), headers={"Cookie": f"hub_session={sid2}"})
            with urllib.request.urlopen(req2_get, timeout=5) as resp:
                bob_prog = json.loads(resp.read().decode("utf-8"))
                self.assertEqual(bob_prog["completed_drills"], [])

            # Logout invalidates Alice's session
            req_out = urllib.request.Request(
                self._url("/auth/logout"),
                data=b"",
                headers={"Cookie": f"hub_session={sid1}", "Origin": f"http://127.0.0.1:{self.port}"},
                method="POST",
            )
            with urllib.request.urlopen(req_out, timeout=5) as resp:
                self.assertEqual(resp.status, 200)
            self.assertIsNone(hub.DB_INSTANCE.get_user_by_session(sid1))
        finally:
            hub.DB_INSTANCE = orig_db
            if orig_id is None:
                os.environ.pop("GITHUB_CLIENT_ID", None)
            else:
                os.environ["GITHUB_CLIENT_ID"] = orig_id
            if orig_sec is None:
                os.environ.pop("GITHUB_CLIENT_SECRET", None)
            else:
                os.environ["GITHUB_CLIENT_SECRET"] = orig_sec

    def test_sliding_window_rate_limiter(self) -> None:
        limiter = hub.SlidingWindowLimiter(max_requests=3, window_seconds=60)
        self.assertEqual(limiter.allow("10.0.0.1")[0], True)
        self.assertEqual(limiter.allow("10.0.0.1")[0], True)
        self.assertEqual(limiter.allow("10.0.0.1")[0], True)
        allowed, retry_after = limiter.allow("10.0.0.1")
        self.assertFalse(allowed)
        self.assertGreaterEqual(retry_after, 1)


if __name__ == "__main__":
    unittest.main()
