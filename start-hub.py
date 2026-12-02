"""Lightweight local server for the Multi-Curriculum Web App Hub.

Serves `app/`, reads `curricula/`, and persists learner progress safely to
`curricula/<slug>/progress.json` with zero third-party dependencies.

Usage:
  python start-hub.py [--port 8765] [--no-browser]
"""

from __future__ import annotations

import argparse
import json
import mimetypes
import os
import re
import threading
import webbrowser
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent
APP_DIR = ROOT / "app"
CURRICULA_DIR = ROOT / "curricula"
SLUG_RE = re.compile(r"^[a-z0-9-]{3,}$")
ID_RE = re.compile(r"^M[0-9]{2,3}[A-Z]?$")
DRILL_ID_RE = re.compile(r"^M[0-9]{2,3}[A-Z]?-D[0-9]+$")
GATE_ID_RE = re.compile(r"^M[0-9]{2,3}[A-Z]?-G[0-9]+$")


def read_json(path: Path) -> object:
    return json.loads(path.read_text(encoding="utf-8-sig"))


def atomic_write_json(path: Path, payload: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, path)


def normalize_progress(slug: str, raw: dict) -> dict:
    drills = list(dict.fromkeys(d for d in raw.get("completed_drills", []) if isinstance(d, str) and DRILL_ID_RE.match(d)))
    gates = list(dict.fromkeys(g for g in raw.get("completed_gates", []) if isinstance(g, str) and GATE_ID_RE.match(g)))
    active = raw.get("active_node_id")
    if active is not None and (not isinstance(active, str) or not ID_RE.match(active)):
        active = None
    return {
        "slug": slug,
        "completed_drills": drills,
        "completed_gates": gates,
        "active_node_id": active,
        "updated_at": datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds"),
    }


def safe_resolve(base: Path, rel_parts: list[str]) -> Path | None:
    if any(p in ("", ".", "..") or "\\" in p or "/" in p for p in rel_parts):
        return None
    target = (base.joinpath(*rel_parts)).resolve()
    try:
        target.relative_to(base.resolve())
    except ValueError:
        return None
    return target


class HubHandler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/health":
            self._send_json(HTTPStatus.OK, {"ok": True})
            return

        if path == "/api/manifest":
            manifest_path = CURRICULA_DIR / "manifest.json"
            if not manifest_path.is_file():
                self._send_json(HTTPStatus.OK, {"curricula": []})
                return
            try:
                self._send_json(HTTPStatus.OK, read_json(manifest_path))
            except (OSError, json.JSONDecodeError) as exc:
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": str(exc)})
            return

        if path == "/api/curriculum":
            slug = parse_qs(parsed.query).get("slug", [""])[0]
            if not SLUG_RE.match(slug):
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid slug"})
                return
            cpath = CURRICULA_DIR / slug / "curriculum.json"
            if not cpath.is_file():
                self._send_json(HTTPStatus.NOT_FOUND, {"error": f"Curriculum '{slug}' not found"})
                return
            try:
                self._send_json(HTTPStatus.OK, read_json(cpath))
            except (OSError, json.JSONDecodeError) as exc:
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": str(exc)})
            return

        if path == "/api/progress":
            slug = parse_qs(parsed.query).get("slug", [""])[0]
            if not SLUG_RE.match(slug):
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid slug"})
                return
            ppath = CURRICULA_DIR / slug / "progress.json"
            if not ppath.is_file():
                self._send_json(
                    HTTPStatus.OK,
                    {"slug": slug, "completed_drills": [], "completed_gates": [], "active_node_id": None, "updated_at": ""},
                )
                return
            try:
                self._send_json(HTTPStatus.OK, read_json(ppath))
            except (OSError, json.JSONDecodeError) as exc:
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": str(exc)})
            return

        if path == "/" or path == "/index.html":
            self._serve_file(APP_DIR / "index.html")
            return

        parts = [p for p in path.lstrip("/").split("/") if p]
        if parts and parts[0] == "curricula":
            target = safe_resolve(CURRICULA_DIR, parts[1:])
        else:
            target = safe_resolve(APP_DIR, parts)

        if target is None or not target.is_file():
            self.send_error(HTTPStatus.NOT_FOUND, "Not Found")
            return
        self._serve_file(target)

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path != "/api/progress":
            self.send_error(HTTPStatus.NOT_FOUND, "Not Found")
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid Content-Length"})
            return
        if length <= 0 or length > 1_000_000:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Payload size out of bounds"})
            return

        try:
            raw = json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"Invalid JSON: {exc}"})
            return

        if not isinstance(raw, dict):
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Body must be a JSON object"})
            return

        slug = raw.get("slug", "")
        if not isinstance(slug, str) or not SLUG_RE.match(slug):
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid slug"})
            return
        if not (CURRICULA_DIR / slug / "curriculum.json").is_file():
            self._send_json(HTTPStatus.NOT_FOUND, {"error": f"Curriculum '{slug}' not found"})
            return

        clean = normalize_progress(slug, raw)
        try:
            atomic_write_json(CURRICULA_DIR / slug / "progress.json", clean)
        except OSError as exc:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": str(exc)})
            return
        self._send_json(HTTPStatus.OK, clean)

    def _serve_file(self, file_path: Path) -> None:
        if not file_path.is_file():
            self.send_error(HTTPStatus.NOT_FOUND, "Not Found")
            return
        ctype, _ = mimetypes.guess_type(str(file_path))
        data = file_path.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", f"{ctype or 'application/octet-stream'}; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def _send_json(self, status: HTTPStatus, payload: object) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format: str, *args: object) -> None:
        pass


def main() -> int:
    parser = argparse.ArgumentParser(description="Start the Curriculum Hub web server.")
    parser.add_argument("--port", type=int, default=8765, help="Port to bind on 127.0.0.1 (default: 8765)")
    parser.add_argument("--no-browser", action="store_true", help="Do not automatically open the browser")
    args = parser.parse_args()

    server = ThreadingHTTPServer(("127.0.0.1", args.port), HubHandler)
    url = f"http://127.0.0.1:{server.server_address[1]}"
    print(f"Curriculum Hub running at {url}")
    print("Press Ctrl+C to stop.")

    if not args.no_browser:
        threading.Timer(0.4, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down Curriculum Hub.")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
