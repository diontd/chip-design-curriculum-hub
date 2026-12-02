"""Deterministic validator for curriculum.json, manifest.json and progress.json.

Single source of truth for structure: ../references/*.schema.json (a small JSON Schema subset is
interpreted here, so the validator needs no third-party packages). On top of the structural check it
runs semantic rules a schema cannot express: DAG integrity, non_goals leakage, measurable mastery
gates, duration consistency, tier ordering and spaced-review references.

Usage:
  validate_curriculum.py <curriculum.json> [--progress progress.json] [--json]
  validate_curriculum.py --manifest <curricula/manifest.json> [--json]

Exit codes: 0 = pass (warnings allowed), 1 = validation errors, 2 = usage / unreadable file.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import defaultdict, deque
from pathlib import Path

REFERENCES_DIR = Path(__file__).resolve().parent.parent / "references"
LOAD_RANK = {"ringan": 0, "sedang": 1, "berat": 2}
NODE_COUNT_RANGE = (6, 12)
HOURS_TOLERANCE = 0.30

# Passive learning verbs: they describe consuming content, not an observable result.
PASSIVE_RE = re.compile(
    r"\b(memahami|paham|mengerti|mengetahui|mengenal|familiar|understand|understands|know|knows|"
    r"learn|belajar|mempelajari|menonton|watch|membaca|read|review)\b",
    re.IGNORECASE,
)
MEASURE_RE = re.compile(r"\d|[<>=\u2264\u2265]")
STOPWORDS = {"dan", "yang", "dengan", "untuk", "atau", "dari", "the", "and", "for", "with", "of", "in", "to"}


class Report:
    """Collects errors and warnings as {code, message, node_ids} records."""

    def __init__(self) -> None:
        self.errors: list[dict] = []
        self.warnings: list[dict] = []

    def err(self, code: str, message: str, node_ids: list[str] | None = None) -> None:
        self.errors.append({"code": code, "message": message, "node_ids": node_ids or []})

    def warn(self, code: str, message: str, node_ids: list[str] | None = None) -> None:
        self.warnings.append({"code": code, "message": message, "node_ids": node_ids or []})

    def as_dict(self, stats: dict | None = None) -> dict:
        return {"passed": not self.errors, "errors": self.errors, "warnings": self.warnings, "stats": stats or {}}


# ---------------------------------------------------------------- JSON Schema subset

def _type_ok(expected: str, value: object) -> bool:
    if expected == "string":
        return isinstance(value, str)
    if expected == "integer":
        return isinstance(value, int) and not isinstance(value, bool)
    if expected == "number":
        return isinstance(value, (int, float)) and not isinstance(value, bool)
    if expected == "boolean":
        return isinstance(value, bool)
    if expected == "object":
        return isinstance(value, dict)
    if expected == "array":
        return isinstance(value, list)
    if expected == "null":
        return value is None
    return False


def schema_issues(schema: dict, value: object, path: str = "") -> list[tuple[str, str]]:
    """Return (path, message) pairs. Supports the keywords used by the project schemas."""
    issues: list[tuple[str, str]] = []
    where = path or "<root>"

    expected = schema.get("type")
    if expected is not None:
        types = expected if isinstance(expected, list) else [expected]
        if not any(_type_ok(t, value) for t in types):
            return [(where, f"expected {'/'.join(types)}, got {type(value).__name__}")]

    if "enum" in schema and value not in schema["enum"]:
        issues.append((where, f"value {value!r} not in {schema['enum']}"))

    if isinstance(value, str):
        if len(value.strip()) < schema.get("minLength", 0):
            issues.append((where, f"string shorter than {schema['minLength']} characters"))
        if "pattern" in schema and not re.search(schema["pattern"], value):
            issues.append((where, f"value {value!r} does not match pattern {schema['pattern']}"))

    if isinstance(value, (int, float)) and not isinstance(value, bool):
        if "minimum" in schema and value < schema["minimum"]:
            issues.append((where, f"{value} is below minimum {schema['minimum']}"))
        if "maximum" in schema and value > schema["maximum"]:
            issues.append((where, f"{value} is above maximum {schema['maximum']}"))

    if isinstance(value, dict):
        for key in schema.get("required", []):
            if key not in value:
                issues.append((where, f"missing required field '{key}'"))
        props = schema.get("properties", {})
        for key, sub in value.items():
            child = f"{path}.{key}" if path else key
            if key in props:
                issues.extend(schema_issues(props[key], sub, child))
            elif schema.get("additionalProperties") is False:
                issues.append((child, "unexpected field"))

    if isinstance(value, list):
        if len(value) < schema.get("minItems", 0):
            issues.append((where, f"needs at least {schema['minItems']} item(s)"))
        if "maxItems" in schema and len(value) > schema["maxItems"]:
            issues.append((where, f"allows at most {schema['maxItems']} item(s)"))
        if schema.get("uniqueItems"):
            keys = [json.dumps(v, sort_keys=True) for v in value]
            if len(set(keys)) != len(keys):
                issues.append((where, "items must be unique"))
        if "items" in schema:
            for i, item in enumerate(value):
                issues.extend(schema_issues(schema["items"], item, f"{path}[{i}]"))

    return issues


def load_schema(name: str) -> dict:
    return json.loads((REFERENCES_DIR / name).read_text(encoding="utf-8"))


def _node_ref(path: str, data: object) -> tuple[list[str], int | None]:
    """Map a schema path like nodes[2].pedagogy.x to ([node id], index)."""
    match = re.match(r"^nodes\[(\d+)\]", path)
    if not match or not isinstance(data, dict):
        return [], None
    idx = int(match.group(1))
    nodes = data.get("nodes")
    if isinstance(nodes, list) and idx < len(nodes) and isinstance(nodes[idx], dict):
        nid = nodes[idx].get("id")
        return ([nid] if isinstance(nid, str) else [f"nodes[{idx}]"]), idx
    return [], idx


# ---------------------------------------------------------------- semantic helpers

def _tokens(text: str) -> list[str]:
    return [t for t in re.findall(r"[a-z0-9]+", text.lower()) if t not in STOPWORDS and len(t) >= 2]


def node_text(node: dict) -> str:
    parts: list[str] = [node["title"], node["summary"], node["theory"]["key_takeaway"]]
    parts += node["theory"]["core_concepts"]
    for d in node["drills"]:
        parts += [d["title"], d["instructions"]]
    mp = node["mini_project"]
    parts += [mp["title"], mp["description"], *mp.get("constraints", [])]
    parts += [g["criterion"] for g in node["mastery_gates"]]
    for r in node["resources"]:
        parts += [r["title"], r.get("note", "")]
    return " ".join(parts)


def check_non_goals(node: dict, non_goals: list[str], rep: Report) -> None:
    text_tokens = _tokens(node_text(node))
    padded = " " + " ".join(text_tokens) + " "
    token_set = set(text_tokens)
    for goal in non_goals:
        goal_tokens = _tokens(goal)
        if not goal_tokens:
            continue
        if " " + " ".join(goal_tokens) + " " in padded:
            rep.err("NON_GOAL_LEAK", f"{node['id']}: text contains non-goal '{goal}'", [node["id"]])
        elif len(goal_tokens) >= 2 and all(t in token_set for t in goal_tokens):
            rep.warn("NON_GOAL_POSSIBLE", f"{node['id']}: all words of non-goal '{goal}' appear (not adjacent)", [node["id"]])


def check_gates(node: dict, rep: Report) -> None:
    for gate in node["mastery_gates"]:
        text = gate["criterion"]
        passive = PASSIVE_RE.search(text)
        measurable = bool(MEASURE_RE.search(text))
        ref = f"{node['id']} ({gate['id']})"
        if passive and not measurable:
            rep.err("GATE_PASSIVE", f"{ref}: passive criterion ('{passive.group(0)}') with no measurable threshold", [node["id"]])
        elif passive:
            rep.warn("GATE_PASSIVE_MIXED", f"{ref}: contains passive verb '{passive.group(0)}'; make sure the result is observable", [node["id"]])
        elif not measurable:
            rep.warn("GATE_NO_THRESHOLD", f"{ref}: no number/threshold found; confirm it is objectively pass/fail", [node["id"]])


def check_time(node: dict, daily_minutes: int | None, rep: Report) -> None:
    nid, ped = node["id"], node["pedagogy"]
    session, sessions = ped["session_minutes"], ped["sessions_count"]
    if daily_minutes is not None and session > daily_minutes:
        rep.err("SESSION_EXCEEDS_DAILY", f"{nid}: session_minutes={session} > learner daily_session_minutes={daily_minutes}", [nid])
    for drill in node["drills"]:
        if drill["duration_minutes"] > session:
            rep.err("DRILL_EXCEEDS_SESSION", f"{nid} ({drill['id']}): {drill['duration_minutes']} min > session_minutes={session}", [nid])
    total_drill = sum(d["duration_minutes"] for d in node["drills"])
    if total_drill > sessions * session:
        rep.err("DRILLS_DONT_FIT", f"{nid}: drills total {total_drill} min but only {sessions}x{session}={sessions * session} min planned", [nid])
    expected = sessions * session / 60
    if abs(ped["estimated_hours"] - expected) > max(0.25, HOURS_TOLERANCE * expected):
        rep.warn("HOURS_MISMATCH", f"{nid}: estimated_hours={ped['estimated_hours']} vs sessions_count x session_minutes = {expected:.2f} h", [nid])


def check_resources(node: dict, rep: Report) -> None:
    for res in node["resources"]:
        if res["type"] != "book" and "url" not in res:
            rep.err("RESOURCE_NO_URL", f"{node['id']}: resource '{res['title']}' ({res['type']}) needs a url", [node["id"]])
        if not res["verified"]:
            rep.warn("RESOURCE_UNVERIFIED", f"{node['id']}: resource '{res['title']}' is verified=false", [node["id"]])


def check_dag(graph: dict[str, dict], rep: Report) -> dict[str, set[str]] | None:
    """Detect cycles, missing prerequisites, and orphans. Returns ancestors per node, or None on cycle."""
    adj: dict[str, list[str]] = defaultdict(list)
    indegree = {nid: 0 for nid in graph}
    prereqs: dict[str, list[str]] = {}
    for nid, node in graph.items():
        raw = node.get("prerequisites")
        plist = [p for p in raw if isinstance(p, str)] if isinstance(raw, list) else []
        prereqs[nid] = plist
        for pre in plist:
            if pre == nid:
                rep.err("SELF_PREREQ", f"{nid}: lists itself as prerequisite", [nid])
            elif pre not in graph:
                rep.err("PREREQ_MISSING", f"{nid}: prerequisite '{pre}' does not exist", [nid])
            else:
                adj[pre].append(nid)
                indegree[nid] += 1

    queue = deque(n for n, d in indegree.items() if d == 0)
    seen = 0
    while queue:
        cur = queue.popleft()
        seen += 1
        for nxt in adj[cur]:
            indegree[nxt] -= 1
            if indegree[nxt] == 0:
                queue.append(nxt)
    if seen != len(graph):
        stuck = sorted(n for n, d in indegree.items() if d > 0)
        rep.err("CYCLE", f"Circular dependency among or downstream of: {stuck}", stuck)
        return None

    capstones = [n for n, node in graph.items() if node.get("is_capstone") is True]
    if not capstones:
        rep.err("NO_CAPSTONE", "No node has is_capstone=true")
    else:
        reach, stack = set(capstones), list(capstones)
        while stack:
            for pre in prereqs[stack.pop()]:
                if pre in graph and pre not in reach:
                    reach.add(pre)
                    stack.append(pre)
        for nid in sorted(set(graph) - reach):
            rep.err("ORPHAN", f"{nid}: no path to a capstone node", [nid])

    ancestors: dict[str, set[str]] = {}

    def collect(nid: str) -> set[str]:
        if nid not in ancestors:
            acc: set[str] = set()
            for pre in prereqs[nid]:
                if pre in graph and pre != nid:
                    acc.add(pre)
                    acc |= collect(pre)
            ancestors[nid] = acc
        return ancestors[nid]

    for nid in graph:
        collect(nid)
    return ancestors


# ---------------------------------------------------------------- curriculum validation

def validate_curriculum(data: object) -> tuple[Report, dict]:
    rep = Report()
    stats: dict = {}
    if not isinstance(data, dict):
        rep.err("SCHEMA", "<root>: expected object")
        return rep, stats

    bad_idx: set[int] = set()
    for path, message in schema_issues(load_schema("curriculum.schema.json"), data):
        node_ids, idx = _node_ref(path, data)
        if idx is not None:
            bad_idx.add(idx)
        rep.err("SCHEMA", f"{path}: {message}", node_ids)

    raw_nodes = data.get("nodes") if isinstance(data.get("nodes"), list) else []
    graph = {n["id"]: n for n in raw_nodes if isinstance(n, dict) and isinstance(n.get("id"), str)}
    ids_seen: set[str] = set()
    for n in raw_nodes:
        nid = n.get("id") if isinstance(n, dict) else None
        if isinstance(nid, str):
            if nid in ids_seen:
                rep.err("DUP_ID", f"Duplicate node id '{nid}'", [nid])
            ids_seen.add(nid)

    ancestors = check_dag(graph, rep) if graph else None
    good = [n for i, n in enumerate(raw_nodes) if i not in bad_idx and isinstance(n, dict) and n.get("id") in graph]
    stats["node_count"] = len(raw_nodes)
    stats["estimated_hours"] = round(
        sum(n["pedagogy"]["estimated_hours"] for n in good if isinstance(n.get("pedagogy"), dict)), 2
    )

    tiers = {t["id"]: t["order"] for t in data.get("tiers", []) if isinstance(t, dict) and isinstance(t.get("id"), str) and isinstance(t.get("order"), int)} if isinstance(data.get("tiers"), list) else {}
    tier_ids = [t.get("id") for t in data.get("tiers", []) if isinstance(t, dict)] if isinstance(data.get("tiers"), list) else []
    if len(set(tier_ids)) != len(tier_ids):
        rep.err("DUP_TIER", "Duplicate tier ids")

    profile = data.get("learner_profile")
    daily = profile.get("daily_session_minutes") if isinstance(profile, dict) else None
    daily = daily if isinstance(daily, int) else None
    spec = data.get("mastery_spec")
    non_goals = [g for g in spec.get("non_goals", []) if isinstance(g, str)] if isinstance(spec, dict) and isinstance(spec.get("non_goals"), list) else []

    if raw_nodes and not NODE_COUNT_RANGE[0] <= len(raw_nodes) <= NODE_COUNT_RANGE[1]:
        rep.warn("NODE_COUNT", f"{len(raw_nodes)} nodes; the adaptive target is {NODE_COUNT_RANGE[0]}-{NODE_COUNT_RANGE[1]}")

    drill_ids: set[str] = set()
    gate_ids: set[str] = set()
    for node in good:
        nid = node["id"]
        if node["tier_id"] not in tiers:
            rep.err("TIER_UNKNOWN", f"{nid}: tier_id '{node['tier_id']}' is not defined in tiers", [nid])
        for drill in node["drills"]:
            if not drill["id"].startswith(f"{nid}-D"):
                rep.err("ID_PREFIX", f"{nid}: drill id '{drill['id']}' must start with '{nid}-D'", [nid])
            if drill["id"] in drill_ids:
                rep.err("DUP_ID", f"Duplicate drill id '{drill['id']}'", [nid])
            drill_ids.add(drill["id"])
            for target in drill.get("spaced_review_of", []):
                if target not in graph:
                    rep.err("SPACED_REVIEW_UNKNOWN", f"{drill['id']}: spaced_review_of '{target}' does not exist", [nid])
                elif ancestors is not None and target not in ancestors.get(nid, set()):
                    rep.err("SPACED_REVIEW_NOT_PRIOR", f"{drill['id']}: '{target}' is not a prerequisite ancestor of {nid}", [nid])
        for gate in node["mastery_gates"]:
            if not gate["id"].startswith(f"{nid}-G"):
                rep.err("ID_PREFIX", f"{nid}: gate id '{gate['id']}' must start with '{nid}-G'", [nid])
            if gate["id"] in gate_ids:
                rep.err("DUP_ID", f"Duplicate gate id '{gate['id']}'", [nid])
            gate_ids.add(gate["id"])

        check_gates(node, rep)
        check_time(node, daily, rep)
        check_resources(node, rep)
        check_non_goals(node, non_goals, rep)

        order = tiers.get(node["tier_id"])
        if order is not None and order >= 2 and not any(d.get("spaced_review_of") for d in node["drills"]):
            rep.warn("SPACED_REVIEW_MISSING", f"{nid}: tier order >= 2 but no drill has spaced_review_of", [nid])
        if order == min(tiers.values(), default=None) and not node["prerequisites"] and node["pedagogy"]["sessions_count"] > 2:
            rep.warn("QUICK_WIN", f"{nid}: entry node takes {node['pedagogy']['sessions_count']} sessions; aim for a win within 1-2", [nid])

        for pre_id in node["prerequisites"]:
            pre = graph.get(pre_id)
            if not pre or not isinstance(pre.get("pedagogy"), dict) or not isinstance(pre.get("tier_id"), str):
                continue
            pre_order, node_order = tiers.get(pre["tier_id"]), tiers.get(node["tier_id"])
            if pre_order is not None and node_order is not None and pre_order > node_order:
                rep.err("TIER_ORDER", f"{nid} (tier order {node_order}) depends on {pre_id} from a later tier (order {pre_order})", [nid, pre_id])
            pre_load = LOAD_RANK.get(pre["pedagogy"].get("cognitive_load"))
            if pre_load is not None and LOAD_RANK[node["pedagogy"]["cognitive_load"]] - pre_load >= 2:
                rep.warn("COGNITIVE_JUMP", f"{pre_id} ({pre['pedagogy']['cognitive_load']}) -> {nid} ({node['pedagogy']['cognitive_load']}): consider a bridge node", [nid])

    stats["drill_count"], stats["gate_count"] = len(drill_ids), len(gate_ids)
    return rep, stats


def validate_progress(progress: object, curriculum: dict) -> Report:
    rep = Report()
    if not isinstance(progress, dict):
        rep.err("SCHEMA", "<root>: expected object")
        return rep
    for path, message in schema_issues(load_schema("progress.schema.json"), progress):
        rep.err("SCHEMA", f"{path}: {message}")
    if progress.get("slug") != curriculum.get("slug"):
        rep.err("PROGRESS_SLUG", f"progress slug '{progress.get('slug')}' != curriculum slug '{curriculum.get('slug')}'")
    nodes = [n for n in curriculum.get("nodes", []) if isinstance(n, dict)]
    drills = {d["id"] for n in nodes for d in n.get("drills", []) if isinstance(d, dict) and "id" in d}
    gates = {g["id"] for n in nodes for g in n.get("mastery_gates", []) if isinstance(g, dict) and "id" in g}
    node_ids = {n.get("id") for n in nodes}
    for key, known in (("completed_drills", drills), ("completed_gates", gates)):
        done = progress.get(key)
        stale = [i for i in done if i not in known] if isinstance(done, list) else []
        if stale:
            rep.warn("PROGRESS_STALE_ID", f"{key} references ids no longer in the curriculum: {stale}")
    active = progress.get("active_node_id")
    if active is not None and active not in node_ids:
        rep.warn("PROGRESS_STALE_ID", f"active_node_id '{active}' is not in the curriculum")
    return rep


# ---------------------------------------------------------------- manifest validation

def validate_manifest(manifest_path: Path, manifest: object) -> Report:
    rep = Report()
    if not isinstance(manifest, dict):
        rep.err("SCHEMA", "<root>: expected object")
        return rep
    for path, message in schema_issues(load_schema("manifest.schema.json"), manifest):
        rep.err("SCHEMA", f"{path}: {message}")
    root = manifest_path.resolve().parent.parent
    slugs: set[str] = set()
    for entry in manifest.get("curricula", []):
        if not isinstance(entry, dict) or not isinstance(entry.get("slug"), str) or not isinstance(entry.get("path"), str):
            continue
        slug = entry["slug"]
        if slug in slugs:
            rep.err("MANIFEST_DUP_SLUG", f"Duplicate slug '{slug}'")
        slugs.add(slug)
        target = root / entry["path"]
        if not target.is_file():
            rep.err("MANIFEST_MISSING_FILE", f"{slug}: {entry['path']} does not exist")
            continue
        try:
            data = json.loads(target.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            rep.err("MANIFEST_BAD_JSON", f"{slug}: {entry['path']} is not valid JSON ({exc})")
            continue
        if data.get("slug") != slug:
            rep.err("MANIFEST_SLUG_MISMATCH", f"{slug}: file declares slug '{data.get('slug')}'")
        nodes = data.get("nodes", [])
        if entry.get("node_count") != len(nodes):
            rep.err("MANIFEST_NODE_COUNT", f"{slug}: manifest node_count={entry.get('node_count')} but file has {len(nodes)}")
        hours = sum(n["pedagogy"]["estimated_hours"] for n in nodes if isinstance(n, dict) and isinstance(n.get("pedagogy"), dict) and isinstance(n["pedagogy"].get("estimated_hours"), (int, float)))
        if isinstance(entry.get("estimated_hours"), (int, float)) and abs(entry["estimated_hours"] - hours) > 0.5:
            rep.warn("MANIFEST_HOURS", f"{slug}: manifest estimated_hours={entry['estimated_hours']} vs sum of nodes={hours:.1f}")
    return rep


# ---------------------------------------------------------------- CLI

def _load_json(path: Path) -> object:
    return json.loads(path.read_text(encoding="utf-8-sig"))


def _print(rep: Report, stats: dict, as_json: bool, label: str) -> None:
    if as_json:
        print(json.dumps(rep.as_dict(stats), ensure_ascii=False))
        return
    for w in rep.warnings:
        print(f"WARN [{w['code']}] {w['message']}")
    for e in rep.errors:
        print(f"FAIL [{e['code']}] {e['message']}")
    verdict = "PASSED" if not rep.errors else "FAILED"
    print(f"{label}: Validation {verdict} ({len(rep.errors)} error(s), {len(rep.warnings)} warning(s)).")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Validate curriculum JSON files.")
    parser.add_argument("curriculum", nargs="?", help="path to curriculum.json")
    parser.add_argument("--manifest", help="validate curricula/manifest.json instead")
    parser.add_argument("--progress", help="progress.json to cross-check against the curriculum")
    parser.add_argument("--json", action="store_true", help="machine-readable output")
    args = parser.parse_args(argv)

    if bool(args.curriculum) == bool(args.manifest):
        parser.print_usage(sys.stderr)
        return 2

    try:
        if args.manifest:
            path = Path(args.manifest)
            rep = validate_manifest(path, _load_json(path))
            _print(rep, {}, args.json, path.name)
            return 1 if rep.errors else 0

        path = Path(args.curriculum)
        data = _load_json(path)
        rep, stats = validate_curriculum(data)
        if args.progress and isinstance(data, dict):
            prep = validate_progress(_load_json(Path(args.progress)), data)
            rep.errors += prep.errors
            rep.warnings += prep.warnings
        _print(rep, stats, args.json, path.name)
        return 1 if rep.errors else 0
    except (OSError, json.JSONDecodeError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
