"""Tests for check_references.py using a local HTTP server (no external network needed)."""

import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

import check_references as cr  # noqa: E402


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/ok":
            self._send(200, "text/html", b"<html><head><title>Basic Calculation of a Buck Converter</title></head></html>")
        elif self.path == "/other":
            self._send(200, "text/html", b"<html><head><title>Cooking pasta at home</title></head></html>")
        elif self.path == "/pdf":
            self._send(200, "application/pdf", b"%PDF-1.4")
        elif self.path == "/blocked":
            self._send(403, "text/html", b"denied")
        else:
            self._send(404, "text/html", b"missing")

    def _send(self, status, ctype, body):
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


class CheckReferences(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = HTTPServer(("127.0.0.1", 0), Handler)
        cls.base = f"http://127.0.0.1:{cls.server.server_address[1]}"
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()

    def status(self, path, title="Basic Calculation of a Buck Converter"):
        return cr.check_url(self.base + path, title, timeout=5)[0]

    def test_matching_title_is_ok(self):
        self.assertEqual(self.status("/ok"), "ok")

    def test_mismatching_title_is_flagged(self):
        self.assertEqual(self.status("/other"), "ok_title_mismatch")

    def test_non_html_is_reachable_but_unchecked(self):
        self.assertEqual(self.status("/pdf"), "ok_title_unchecked")

    def test_404_is_dead(self):
        self.assertEqual(self.status("/gone"), "dead")

    def test_403_is_inconclusive_not_dead(self):
        self.assertEqual(self.status("/blocked"), "inconclusive")

    def test_connection_failure_is_unreachable(self):
        self.assertEqual(cr.check_url("http://127.0.0.1:9/x", "anything", timeout=2)[0], "unreachable")

    def test_curriculum_report_flags_dead_link_and_false_verified_claim(self):
        data = {"nodes": [{"id": "M01", "resources": [
            {"title": "Basic Calculation of a Buck Converter", "type": "docs", "url": self.base + "/other", "verified": True},
            {"title": "Missing page", "type": "docs", "url": self.base + "/gone", "verified": False},
            {"title": "A book", "type": "book", "verified": False},
        ]}]}
        report = cr.check_curriculum(data, timeout=5)
        self.assertEqual(len(report["results"]), 2)
        self.assertEqual(report["dead"], 1)
        self.assertEqual(len(report["problems"]), 2)

    def test_title_overlap_math(self):
        self.assertGreaterEqual(cr.title_overlap("Buck Converter Power Stage", "Basic Calculation of a Buck Converter's Power Stage"), 0.9)
        self.assertLess(cr.title_overlap("Buck Converter", "Cooking pasta"), 0.4)


if __name__ == "__main__":
    unittest.main()
