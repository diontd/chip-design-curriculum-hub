"""Check that curriculum resource URLs are reachable and plausibly match their declared title.

This replaces trusting the LLM's `verified` flag with an actual HTTP check. It is read-only: it never
edits the curriculum. Sites that answer 401/403/429 (often bot protection) are reported as
`inconclusive`; the script does not try to get around such protections.

Usage:  check_references.py <curriculum.json> [--timeout 12] [--json]
Exit codes: 0 = no dead links, 1 = at least one dead link (404/410), 2 = usage / unreadable file.

Statuses per resource:
  ok                  reachable and the page title matches the resource title
  ok_title_unchecked  reachable, but not HTML (e.g. PDF) so the title could not be compared
  ok_title_mismatch   reachable, but the page title shares little with the resource title
  inconclusive        blocked (401/403/429) or server error (5xx); needs a human look
  unreachable         DNS/timeout/connection failure (may simply mean you are offline)
  dead                404 or 410
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

USER_AGENT = "Mozilla/5.0 (compatible; CurriculumReferenceChecker/1.0)"
MAX_BYTES = 200_000
TITLE_OVERLAP_MIN = 0.4
STOPWORDS = {"the", "and", "for", "with", "of", "in", "to", "a", "an", "dan", "yang", "untuk", "dengan", "atau"}


def _tokens(text: str) -> set[str]:
    return {t for t in re.findall(r"[a-z0-9]+", text.lower()) if len(t) >= 3 and t not in STOPWORDS}


def title_overlap(expected: str, page_title: str) -> float:
    """Share of the expected title's significant words that also occur in the page title."""
    want = _tokens(expected)
    return len(want & _tokens(page_title)) / len(want) if want else 1.0


def _page_title(body: str) -> str:
    match = re.search(r"<title[^>]*>(.*?)</title>", body, re.IGNORECASE | re.DOTALL)
    return re.sub(r"\s+", " ", match.group(1)).strip() if match else ""


def check_url(url: str, expected_title: str, timeout: float) -> tuple[str, str]:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "text/html,*/*"})
    try:
        with urllib.request.urlopen(request, timeout=timeout) as resp:
            content_type = resp.headers.get("Content-Type", "")
            body = resp.read(MAX_BYTES)
    except urllib.error.HTTPError as exc:
        if exc.code in (404, 410):
            return "dead", f"HTTP {exc.code}"
        return "inconclusive", f"HTTP {exc.code}"
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        return "unreachable", str(getattr(exc, "reason", exc))

    if "html" not in content_type.lower():
        return "ok_title_unchecked", f"content-type {content_type or 'unknown'}"
    page_title = _page_title(body.decode("utf-8", errors="replace"))
    if not page_title:
        return "ok_title_unchecked", "page has no <title>"
    overlap = title_overlap(expected_title, page_title)
    if overlap >= TITLE_OVERLAP_MIN:
        return "ok", f"page title: {page_title}"
    return "ok_title_mismatch", f"page title '{page_title}' overlaps {overlap:.0%} with '{expected_title}'"


def check_curriculum(data: dict, timeout: float) -> dict:
    results = []
    for node in data.get("nodes", []):
        for res in node.get("resources", []):
            url = res.get("url")
            if not url:
                continue
            status, detail = check_url(url, res.get("title", ""), timeout)
            results.append(
                {
                    "node_id": node.get("id"),
                    "title": res.get("title"),
                    "url": url,
                    "verified_claim": bool(res.get("verified")),
                    "status": status,
                    "detail": detail,
                }
            )
    counts: dict[str, int] = {}
    for r in results:
        counts[r["status"]] = counts.get(r["status"], 0) + 1
    # Flag claims that the evidence contradicts: marked verified but the link is dead or mismatched.
    problems = [
        {"node_id": r["node_id"], "message": f"{r['title']}: {r['status']} ({r['detail']})"}
        for r in results
        if r["status"] == "dead" or (r["verified_claim"] and r["status"] == "ok_title_mismatch")
    ]
    return {"results": results, "counts": counts, "problems": problems, "dead": counts.get("dead", 0)}


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description="Check curriculum resource URLs.")
    parser.add_argument("curriculum")
    parser.add_argument("--timeout", type=float, default=12.0)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    try:
        data = json.loads(Path(args.curriculum).read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2

    report = check_curriculum(data, args.timeout)
    if args.json:
        print(json.dumps(report, ensure_ascii=False))
    else:
        for r in report["results"]:
            print(f"{r['status']:<19} {r['node_id']}  {r['url']}  ({r['detail']})")
        print(f"Checked {len(report['results'])} URL(s): {report['counts']}")
    return 1 if report["dead"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
