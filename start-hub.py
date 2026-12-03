"""Multi-user & local server for the SkillByte Chip Design Curriculum Hub.

Supports two seamless modes with zero third-party dependencies:
1. Local Dev Mode (default on 127.0.0.1 when no OAuth env vars are set):
   persists progress atomically to `curricula/<slug>/progress.json`.
2. Public Multi-User Mode (when GITHUB_CLIENT_ID or GOOGLE_CLIENT_ID is set):
   authenticates users via OAuth2, stores sessions & per-user progress in
   SQLite (WAL mode), and enforces sliding-window rate limiting behind Caddy TLS.

Usage:
  python start-hub.py [--host 127.0.0.1] [--port 8765] [--no-browser]
"""

from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import sqlite3
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from collections import defaultdict, deque
from contextlib import contextmanager
from datetime import datetime, timezone
from http import HTTPStatus
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlparse

ROOT = Path(__file__).resolve().parent
APP_DIR = ROOT / "app"
CURRICULA_DIR = ROOT / "curricula"
DEFAULT_DB_PATH = ROOT / "data" / "hub.db"

SLUG_RE = re.compile(r"^[a-z0-9-]{3,}$")
ID_RE = re.compile(r"^M[0-9]{2,3}[A-Z]?$")
DRILL_ID_RE = re.compile(r"^M[0-9]{2,3}[A-Z]?-D[0-9]+$")
GATE_ID_RE = re.compile(r"^M[0-9]{2,3}[A-Z]?-G[0-9]+$")

CSP_POLICY = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
    "font-src 'self' https://fonts.gstatic.com; "
    "img-src 'self' data: https://avatars.githubusercontent.com https://lh3.googleusercontent.com; "
    "connect-src 'self'; "
    "frame-ancestors 'none'; "
    "base-uri 'self'; "
    "form-action 'self'"
)

_PROGRESS_LOCKS: dict[str, threading.Lock] = {}
_LOCKS_GUARD = threading.Lock()
_DB_LOCK = threading.Lock()


def get_slug_lock(slug: str) -> threading.Lock:
    with _LOCKS_GUARD:
        return _PROGRESS_LOCKS.setdefault(slug, threading.Lock())


def read_json(path: Path) -> object:
    return json.loads(path.read_text(encoding="utf-8-sig"))


def atomic_write_json(path: Path, payload: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    data = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    fd, tmp_name = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=str(path.parent))
    tmp_path = Path(tmp_name)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            handle.write(data)
        os.replace(tmp_path, path)
    except Exception:
        tmp_path.unlink(missing_ok=True)
        raise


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


class SlidingWindowLimiter:
    """Thread-safe per-IP sliding-window rate limiter."""

    def __init__(self, max_requests: int = 120, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str) -> tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - self.window
        with self._lock:
            q = self._hits[key]
            while q and q[0] < cutoff:
                q.popleft()
            if len(q) >= self.max_requests:
                retry_after = max(1, int(self.window - (now - q[0])))
                return False, retry_after
            q.append(now)
            return True, 0


class HubDatabase:
    """SQLite WAL store for OAuth2 users, sessions, and per-user curriculum progress."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    @contextmanager
    def _connect(self):
        conn = sqlite3.connect(str(self.db_path), timeout=10.0)
        conn.row_factory = sqlite3.Row
        try:
            conn.execute("PRAGMA journal_mode=WAL")
            conn.execute("PRAGMA foreign_keys=ON")
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def _init_schema(self) -> None:
        with _DB_LOCK, self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    provider TEXT NOT NULL,
                    provider_id TEXT NOT NULL,
                    username TEXT NOT NULL,
                    avatar_url TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    UNIQUE(provider, provider_id)
                );
                CREATE TABLE IF NOT EXISTS sessions (
                    sid_hash TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    expires_at INTEGER NOT NULL
                );
                CREATE TABLE IF NOT EXISTS progress (
                    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    slug TEXT NOT NULL,
                    completed_drills TEXT NOT NULL,
                    completed_gates TEXT NOT NULL,
                    active_node_id TEXT,
                    updated_at TEXT NOT NULL,
                    PRIMARY KEY (user_id, slug)
                );
                """
            )

    def upsert_user(self, provider: str, provider_id: str, username: str, avatar_url: str = "") -> dict:
        now = datetime.now(timezone.utc).isoformat(timespec="seconds")
        uid = f"{provider}:{provider_id}"
        with _DB_LOCK, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO users (id, provider, provider_id, username, avatar_url, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(provider, provider_id) DO UPDATE SET
                    username = excluded.username,
                    avatar_url = excluded.avatar_url
                """,
                (uid, provider, provider_id, username, avatar_url, now),
            )
            row = conn.execute("SELECT id, provider, username, avatar_url FROM users WHERE id = ?", (uid,)).fetchone()
            return dict(row)

    def create_session(self, user_id: str, ttl_seconds: int = 60 * 60 * 24 * 14) -> str:
        raw_sid = secrets.token_urlsafe(32)
        sid_hash = hashlib.sha256(raw_sid.encode("utf-8")).hexdigest()
        expires = int(time.time()) + ttl_seconds
        with _DB_LOCK, self._connect() as conn:
            conn.execute("DELETE FROM sessions WHERE expires_at < ?", (int(time.time()),))
            conn.execute("INSERT INTO sessions (sid_hash, user_id, expires_at) VALUES (?, ?, ?)", (sid_hash, user_id, expires))
        return raw_sid

    def get_user_by_session(self, raw_sid: str) -> dict | None:
        if not raw_sid:
            return None
        sid_hash = hashlib.sha256(raw_sid.encode("utf-8")).hexdigest()
        now = int(time.time())
        with _DB_LOCK, self._connect() as conn:
            row = conn.execute(
                """
                SELECT u.id, u.provider, u.username, u.avatar_url
                FROM sessions s
                JOIN users u ON u.id = s.user_id
                WHERE s.sid_hash = ? AND s.expires_at > ?
                """,
                (sid_hash, now),
            ).fetchone()
            return dict(row) if row else None

    def delete_session(self, raw_sid: str) -> None:
        if not raw_sid:
            return
        sid_hash = hashlib.sha256(raw_sid.encode("utf-8")).hexdigest()
        with _DB_LOCK, self._connect() as conn:
            conn.execute("DELETE FROM sessions WHERE sid_hash = ?", (sid_hash,))

    def get_progress(self, user_id: str, slug: str) -> dict:
        with _DB_LOCK, self._connect() as conn:
            row = conn.execute(
                "SELECT completed_drills, completed_gates, active_node_id, updated_at FROM progress WHERE user_id = ? AND slug = ?",
                (user_id, slug),
            ).fetchone()
        if not row:
            return {"slug": slug, "completed_drills": [], "completed_gates": [], "active_node_id": None, "updated_at": ""}
        return {
            "slug": slug,
            "completed_drills": json.loads(row["completed_drills"]),
            "completed_gates": json.loads(row["completed_gates"]),
            "active_node_id": row["active_node_id"],
            "updated_at": row["updated_at"],
        }

    def save_progress(self, user_id: str, clean: dict) -> dict:
        with _DB_LOCK, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO progress (user_id, slug, completed_drills, completed_gates, active_node_id, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_id, slug) DO UPDATE SET
                    completed_drills = excluded.completed_drills,
                    completed_gates = excluded.completed_gates,
                    active_node_id = excluded.active_node_id,
                    updated_at = excluded.updated_at
                """,
                (
                    user_id,
                    clean["slug"],
                    json.dumps(clean["completed_drills"]),
                    json.dumps(clean["completed_gates"]),
                    clean["active_node_id"],
                    clean["updated_at"],
                ),
            )
        return clean


def configured_providers() -> list[str]:
    providers = []
    if os.environ.get("GITHUB_CLIENT_ID") and os.environ.get("GITHUB_CLIENT_SECRET"):
        providers.append("github")
    if os.environ.get("GOOGLE_CLIENT_ID") and os.environ.get("GOOGLE_CLIENT_SECRET"):
        providers.append("google")
    return providers


def _oauth_http_json(url: str, data: dict | None = None, headers: dict | None = None) -> dict:
    req_headers = {"Accept": "application/json", "User-Agent": "SkillByteCurriculumHub/2.0", **(headers or {})}
    encoded = urlencode(data).encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=encoded, headers=req_headers)
    with urllib.request.urlopen(req, timeout=10.0) as resp:
        return json.loads(resp.read().decode("utf-8"))


def exchange_oauth_user(provider: str, code: str, redirect_uri: str) -> dict:
    if provider == "github":
        tok = _oauth_http_json(
            "https://github.com/login/oauth/access_token",
            data={
                "client_id": os.environ["GITHUB_CLIENT_ID"],
                "client_secret": os.environ["GITHUB_CLIENT_SECRET"],
                "code": code,
                "redirect_uri": redirect_uri,
            },
        )
        access_token = tok.get("access_token", "")
        if not access_token:
            raise ValueError("Missing GitHub access token")
        profile = _oauth_http_json(
            "https://api.github.com/user",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        return {
            "provider": "github",
            "provider_id": str(profile["id"]),
            "username": str(profile.get("login") or profile.get("name") or "github-user"),
            "avatar_url": str(profile.get("avatar_url") or ""),
        }
    if provider == "google":
        tok = _oauth_http_json(
            "https://oauth2.googleapis.com/token",
            data={
                "client_id": os.environ["GOOGLE_CLIENT_ID"],
                "client_secret": os.environ["GOOGLE_CLIENT_SECRET"],
                "code": code,
                "redirect_uri": redirect_uri,
                "grant_type": "authorization_code",
            },
        )
        access_token = tok.get("access_token", "")
        if not access_token:
            raise ValueError("Missing Google access token")
        profile = _oauth_http_json(
            "https://openidconnect.googleapis.com/v1/userinfo",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        return {
            "provider": "google",
            "provider_id": str(profile["sub"]),
            "username": str(profile.get("name") or profile.get("email") or "google-user"),
            "avatar_url": str(profile.get("picture") or ""),
        }
    raise ValueError(f"Unsupported provider: {provider}")


RATE_LIMITER = SlidingWindowLimiter(max_requests=120, window_seconds=60)
AUTH_LIMITER = SlidingWindowLimiter(max_requests=25, window_seconds=60)
DB_INSTANCE: HubDatabase | None = None


def get_db() -> HubDatabase:
    global DB_INSTANCE
    if DB_INSTANCE is None:
        db_path = Path(os.environ.get("HUB_DB_PATH") or DEFAULT_DB_PATH)
        DB_INSTANCE = HubDatabase(db_path)
    return DB_INSTANCE


class HubHandler(BaseHTTPRequestHandler):
    def setup(self) -> None:
        super().setup()
        self.request.settimeout(10.0)

    def _client_ip(self) -> str:
        if os.environ.get("TRUST_PROXY") == "1":
            fwd = self.headers.get("X-Forwarded-For", "").split(",")[0].strip()
            if fwd:
                return fwd
        return self.client_address[0] if self.client_address else "unknown"

    def _check_rate_limit(self, strict: bool = False) -> bool:
        limiter = AUTH_LIMITER if strict else RATE_LIMITER
        allowed, retry_after = limiter.allow(self._client_ip())
        if not allowed:
            self.send_response(HTTPStatus.TOO_MANY_REQUESTS)
            self.send_header("Retry-After", str(retry_after))
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self._send_security_headers()
            body = json.dumps({"error": "Rate limit exceeded"}).encode("utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return False
        return True

    def _public_origin(self) -> str:
        env_origin = os.environ.get("PUBLIC_ORIGIN", "").rstrip("/")
        if env_origin:
            return env_origin
        host = self.headers.get("Host", "127.0.0.1:8765")
        proto = "https" if (os.environ.get("TRUST_PROXY") == "1" and self.headers.get("X-Forwarded-Proto") == "https") else "http"
        return f"{proto}://{host}"

    def _is_https(self) -> bool:
        return self._public_origin().startswith("https://")

    def _is_allowed_origin(self) -> bool:
        allowed_hosts = {"127.0.0.1", "localhost"}
        pub = os.environ.get("PUBLIC_ORIGIN", "").rstrip("/")
        if pub:
            parsed_pub = urlparse(pub)
            if parsed_pub.hostname:
                allowed_hosts.add(parsed_pub.hostname)
        origin = self.headers.get("Origin")
        if origin:
            p = urlparse(origin)
            return p.scheme in ("http", "https") and p.hostname in allowed_hosts
        referer = self.headers.get("Referer")
        if referer:
            p = urlparse(referer)
            return p.scheme in ("http", "https") and p.hostname in allowed_hosts
        return True

    def _cookies(self) -> SimpleCookie:
        cookie = SimpleCookie()
        raw = self.headers.get("Cookie", "")
        if raw:
            cookie.load(raw)
        return cookie

    def _current_user(self) -> dict | None:
        if not configured_providers():
            return None
        c = self._cookies().get("hub_session")
        return get_db().get_user_by_session(c.value) if c else None

    def _cookie_header(self, name: str, value: str, max_age: int) -> str:
        secure = "; Secure" if self._is_https() else ""
        return f"{name}={value}; Path=/; Max-Age={max_age}; HttpOnly; SameSite=Lax{secure}"

    def do_GET(self) -> None:
        if not self._check_rate_limit(strict=False):
            return

        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/health":
            self._send_json(HTTPStatus.OK, {"ok": True, "auth_enabled": bool(configured_providers())})
            return

        if path == "/auth/status":
            providers = configured_providers()
            user = self._current_user() if providers else None
            self._send_json(HTTPStatus.OK, {"auth_enabled": bool(providers), "providers": providers, "user": user})
            return

        if path == "/auth/login":
            if not self._check_rate_limit(strict=True):
                return
            provider = parse_qs(parsed.query).get("provider", ["github"])[0]
            if provider not in configured_providers():
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "OAuth provider not configured"})
                return
            state_tok = secrets.token_urlsafe(24)
            redirect_uri = f"{self._public_origin()}/auth/callback?provider={provider}"
            if provider == "github":
                auth_url = "https://github.com/login/oauth/authorize?" + urlencode({
                    "client_id": os.environ["GITHUB_CLIENT_ID"],
                    "redirect_uri": redirect_uri,
                    "scope": "read:user",
                    "state": state_tok,
                })
            else:
                auth_url = "https://accounts.google.com/o/oauth2/v2/auth?" + urlencode({
                    "client_id": os.environ["GOOGLE_CLIENT_ID"],
                    "redirect_uri": redirect_uri,
                    "response_type": "code",
                    "scope": "openid profile",
                    "state": state_tok,
                })
            self.send_response(HTTPStatus.FOUND)
            self.send_header("Location", auth_url)
            self.send_header("Set-Cookie", self._cookie_header("oauth_state", state_tok, 600))
            self._send_security_headers()
            self.end_headers()
            return

        if path == "/auth/callback":
            if not self._check_rate_limit(strict=True):
                return
            qs = parse_qs(parsed.query)
            provider = qs.get("provider", [""])[0]
            code = qs.get("code", [""])[0]
            state_param = qs.get("state", [""])[0]
            state_cookie = self._cookies().get("oauth_state")
            if (
                provider not in configured_providers()
                or not code
                or not state_cookie
                or not hmac.compare_digest(state_cookie.value, state_param)
            ):
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid OAuth state or code"})
                return
            try:
                redirect_uri = f"{self._public_origin()}/auth/callback?provider={provider}"
                profile = exchange_oauth_user(provider, code, redirect_uri)
                db = get_db()
                user = db.upsert_user(profile["provider"], profile["provider_id"], profile["username"], profile["avatar_url"])
                sid = db.create_session(user["id"])
            except Exception as exc:  # noqa: BLE001
                print(f"[oauth:{provider}] {exc}", file=sys.stderr)
                self._send_json(HTTPStatus.BAD_GATEWAY, {"error": "OAuth authentication failed"})
                return
            self.send_response(HTTPStatus.FOUND)
            self.send_header("Location", "/")
            self.send_header("Set-Cookie", self._cookie_header("oauth_state", "", 0))
            self.send_header("Set-Cookie", self._cookie_header("hub_session", sid, 60 * 60 * 24 * 14))
            self._send_security_headers()
            self.end_headers()
            return

        if path == "/api/manifest":
            manifest_path = CURRICULA_DIR / "manifest.json"
            if not manifest_path.is_file():
                self._send_json(HTTPStatus.OK, {"curricula": []})
                return
            try:
                self._send_json(HTTPStatus.OK, read_json(manifest_path))
            except (OSError, json.JSONDecodeError) as exc:
                print(f"[manifest] {exc}", file=sys.stderr)
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": "Failed to read manifest"})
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
                print(f"[curriculum:{slug}] {exc}", file=sys.stderr)
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": "Failed to read curriculum data"})
            return

        if path == "/api/progress":
            slug = parse_qs(parsed.query).get("slug", [""])[0]
            if not SLUG_RE.match(slug):
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid slug"})
                return
            if configured_providers():
                user = self._current_user()
                if not user:
                    self._send_json(
                        HTTPStatus.OK,
                        {"slug": slug, "completed_drills": [], "completed_gates": [], "active_node_id": None, "updated_at": "", "guest": True},
                    )
                    return
                self._send_json(HTTPStatus.OK, get_db().get_progress(user["id"], slug))
                return

            ppath = CURRICULA_DIR / slug / "progress.json"
            if not ppath.is_file():
                self._send_json(
                    HTTPStatus.OK,
                    {"slug": slug, "completed_drills": [], "completed_gates": [], "active_node_id": None, "updated_at": ""},
                )
                return
            try:
                with get_slug_lock(slug):
                    data = read_json(ppath)
                self._send_json(HTTPStatus.OK, data)
            except (OSError, json.JSONDecodeError) as exc:
                print(f"[progress:read:{slug}] {exc}", file=sys.stderr)
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": "Failed to read progress data"})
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
        if not self._check_rate_limit(strict=True):
            return

        parsed = urlparse(self.path)
        if not self._is_allowed_origin():
            self._send_json(HTTPStatus.FORBIDDEN, {"error": "Forbidden origin"})
            return

        if parsed.path == "/auth/logout":
            c = self._cookies().get("hub_session")
            if c and configured_providers():
                get_db().delete_session(c.value)
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Set-Cookie", self._cookie_header("hub_session", "", 0))
            self._send_security_headers()
            body = b'{"ok": true}'
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if parsed.path != "/api/progress":
            self.send_error(HTTPStatus.NOT_FOUND, "Not Found")
            return

        if configured_providers():
            user = self._current_user()
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Authentication required"})
                return
        else:
            user = None

        ctype = self.headers.get("Content-Type", "").split(";")[0].strip().lower()
        if ctype != "application/json":
            self._send_json(HTTPStatus.UNSUPPORTED_MEDIA_TYPE, {"error": "Content-Type must be application/json"})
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
        except (UnicodeDecodeError, json.JSONDecodeError):
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid JSON body"})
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
        if user:
            saved = get_db().save_progress(user["id"], clean)
            self._send_json(HTTPStatus.OK, saved)
            return

        try:
            with get_slug_lock(slug):
                atomic_write_json(CURRICULA_DIR / slug / "progress.json", clean)
        except OSError as exc:
            print(f"[progress:write:{slug}] {exc}", file=sys.stderr)
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": "Failed to save progress"})
            return
        self._send_json(HTTPStatus.OK, clean)

    def _send_security_headers(self) -> None:
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", CSP_POLICY)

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
        self._send_security_headers()
        self.end_headers()
        self.wfile.write(data)

    def _send_json(self, status: HTTPStatus, payload: object) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self._send_security_headers()
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format: str, *args: object) -> None:
        pass


def main() -> int:
    parser = argparse.ArgumentParser(description="Start the Curriculum Hub web server.")
    parser.add_argument("--host", default=os.environ.get("HUB_HOST", "127.0.0.1"), help="Host to bind (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=int(os.environ.get("HUB_PORT", "8765")), help="Port to bind (default: 8765)")
    parser.add_argument("--no-browser", action="store_true", help="Do not automatically open the browser")
    args = parser.parse_args()

    server = ThreadingHTTPServer((args.host, args.port), HubHandler)
    url = f"http://{args.host}:{server.server_address[1]}"
    print(f"Curriculum Hub running at {url} (auth={'enabled' if configured_providers() else 'local-dev'})")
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
