"""run_workflow script: parallel module authoring plus an autonomous, evidence-driven refine loop.

Run it with the `run_workflow` tool after Checkpoint 2 (Skill Tree) is approved. Every iteration
(1) assembles the full curriculum, (2) runs the deterministic validator and the URL checker, then
(3) asks an independent LLM auditor only for what scripts cannot judge. Flagged nodes are revised in
parallel until everything passes or `max_iterations` is reached. The loop never asks the user anything.

Args:
  slug (str)                    curriculum slug, ^[a-z0-9-]+$
  title, domain (str)
  learner_profile (dict)        {"daily_session_minutes": 40, "workday_context": "..."}
  mastery_spec (dict)           target_output, real_world_constraints, entry_baseline, non_goals
  tiers (list[dict])            [{"id","order","name","description"}]
  nodes_blueprint (list[dict])  approved stubs: id, tier_id, title, summary, prerequisites, dimensions, is_capstone
  learner_context (str, opt)    tools/instruments the learner owns, routine notes
  max_iterations (int, opt)     refine rounds after the first evaluation (default 3)
  check_urls (bool, opt)        run check_references.py each round (default true)
  author_model / auditor_model  agent model tiers (defaults "inherit" / "pro"); use a different
                                tier for the auditor so author and reviewer do not share blind spots
  output_dir (str, opt)         where curriculum.draft.json and build-log.json go
                                (default <workspace>/curricula/<slug>)

Outputs: curriculum.draft.json (never curriculum.json; finalising happens after Checkpoint 3) and
build-log.json with one entry per iteration. The printed summary is small on purpose.
"""

import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(WORKSPACES[0]) if WORKSPACES else Path.cwd()
SKILL_DIR = ROOT / ".agents" / "skills" / "curriculum-copilot"

slug = args["slug"]
if not re.fullmatch(r"[a-z0-9-]{3,}", slug):
    raise ValueError(f"Invalid slug: {slug!r}")
MAX_ITERS = int(args.get("max_iterations", 3))
CHECK_URLS = bool(args.get("check_urls", True))
AUTHOR_MODEL = args.get("author_model", "inherit")
AUDITOR_MODEL = args.get("auditor_model", "pro")
OUT_DIR = Path(args.get("output_dir") or ROOT / "curricula" / slug)
learner_context = args.get("learner_context", "40 minutes/day after an 8-hour workday")
mastery_spec = args["mastery_spec"]
blueprint = args["nodes_blueprint"]
ordered_ids = [stub["id"] for stub in blueprint]

CURRICULUM_SCHEMA = json.loads((SKILL_DIR / "references" / "curriculum.schema.json").read_text(encoding="utf-8"))
NODE_SCHEMA = CURRICULUM_SCHEMA["properties"]["nodes"]["items"]

AUDIT_SCHEMA = {
    "type": "object",
    "required": ["passed", "nodes_to_fix", "notes"],
    "properties": {
        "passed": {"type": "boolean"},
        "nodes_to_fix": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["node_id", "reason"],
                "properties": {"node_id": {"type": "string"}, "reason": {"type": "string"}},
            },
        },
        "notes": {"type": "array", "items": {"type": "string"}},
    },
}


def assemble(modules_by_id):
    return {
        "schema_version": "1.0",
        "slug": slug,
        "title": args["title"],
        "domain": args["domain"],
        "learner_profile": args["learner_profile"],
        "mastery_spec": mastery_spec,
        "tiers": args["tiers"],
        "nodes": [modules_by_id[mid] for mid in ordered_ids if mid in modules_by_id],
    }


def run_script(script, curriculum, extra=()):
    """Run a skill script against a temp copy of the curriculum and parse its --json output."""
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "curriculum.json"
        path.write_text(json.dumps(curriculum, ensure_ascii=False), encoding="utf-8")
        env = {**os.environ, "PYTHONUTF8": "1", "PYTHONIOENCODING": "utf-8"}
        proc = subprocess.run(
            [sys.executable, str(SKILL_DIR / "scripts" / script), str(path), "--json", *extra],
            capture_output=True, text=True, encoding="utf-8", errors="replace", env=env,
        )
    if proc.returncode not in (0, 1):
        raise RuntimeError(f"{script} crashed (exit {proc.returncode}): {proc.stderr.strip()[:500]}")
    return json.loads(proc.stdout)


async def run_agent(prompt, schema, role, model):
    """One agent call with a single retry, so one flaky agent cannot cancel a whole parallel batch."""
    for attempt in (1, 2):
        try:
            return await agent(prompt, schema=schema, role=role, type_name="self", model=model)
        except Exception as exc:  # noqa: BLE001 - the platform raises several error types
            log(f"{role}: attempt {attempt} failed: {exc}")
    return None


def author_prompt(stub):
    return (
        f"Author the full module for node {stub['id']} ({stub['title']}).\n"
        "Read and follow AGENTS.md plus skills `module-craft` and `pedagogy-psychology`.\n"
        f"Domain: {args['domain']}\nLearner context: {learner_context}\n"
        f"Learner profile: {json.dumps(args['learner_profile'], ensure_ascii=False)}\n"
        f"Mastery spec: {json.dumps(mastery_spec, ensure_ascii=False)}\n"
        f"Node blueprint: {json.dumps(stub, ensure_ascii=False)}\n"
        "Hard rules (a script validator will check them, so violations are rejected):\n"
        "- <= 3 new concepts; every drill and session <= learner daily_session_minutes.\n"
        "- sum(drill minutes) <= sessions_count * session_minutes; estimated_hours ~ sessions_count * session_minutes / 60.\n"
        "- Mastery gates: observable pass/fail with a number or threshold; no 'understand/read/watch'.\n"
        "- Nothing from non_goals may appear anywhere, including resource notes.\n"
        "- Drill ids '<nodeId>-D<n>', gate ids '<nodeId>-G<n>'. Tier 2+ nodes need a drill with spaced_review_of (prerequisite ancestors only).\n"
        "- Resources: verify with search_web; verified=true only if confirmed; non-book resources need a url; never invent URLs.\n"
        "Return the node JSON via `finish`, matching the schema exactly (no extra fields)."
    )


def revise_prompt(module, reasons):
    bullet_list = "\n".join(f"- {r}" for r in reasons)
    return (
        f"Revise module {module['id']} ({module['title']}) so every finding below is fixed.\n"
        "Read and follow AGENTS.md plus skills `module-craft` and `pedagogy-psychology`.\n"
        f"Mastery spec: {json.dumps(mastery_spec, ensure_ascii=False)}\n"
        f"Findings:\n{bullet_list}\n"
        f"Current module JSON: {json.dumps(module, ensure_ascii=False)}\n"
        "Keep id, tier_id and prerequisites unchanged unless a finding explicitly concerns them. "
        "Re-verify any resource you replace with search_web. Return the full revised node via `finish`."
    )


def audit_prompt(curriculum, det_report, url_report):
    return (
        "Act as `curriculum-auditor` (.agents/skills/curriculum-auditor/SKILL.md). You are an independent reviewer.\n"
        "Scripts already checked structure, DAG, numbers, passive wording, durations and non_goals keywords: "
        f"{json.dumps(det_report['warnings'], ensure_ascii=False)}\n"
        f"URL check summary: {json.dumps((url_report or {}).get('counts', 'skipped'))}\n"
        "Judge only what scripts cannot: (1) do gates truly measure the stated skill and are they achievable by the "
        "learner, (2) any real difficulty cliff between a prerequisite and its dependent, (3) do drills and resources "
        "actually teach what the node claims, (4) semantic non_goals leakage with different wording, (5) resources that "
        "look invented (titles/authors/URLs you do not recognise).\n"
        f"Mastery spec: {json.dumps(mastery_spec, ensure_ascii=False)}\n"
        f"Curriculum: {json.dumps(curriculum, ensure_ascii=False)}\n"
        "Set passed=true only if nothing critical or major remains; list each defective node with an actionable reason."
    )


def issues_by_node(det_report, url_report, audit):
    """Merge findings from all evidence sources into {node_id: [reasons]} plus unattributed ones."""
    per_node, global_issues = {}, []
    for item in det_report["errors"]:
        targets = [n for n in item["node_ids"] if n in ordered_ids]
        reason = f"[{item['code']}] {item['message']}"
        if not targets:
            global_issues.append(reason)
        for nid in targets:
            per_node.setdefault(nid, []).append(reason)
    for item in (url_report or {}).get("problems", []):
        if item["node_id"] in ordered_ids:
            per_node.setdefault(item["node_id"], []).append(f"[URL] {item['message']}")
    for item in (audit or {}).get("nodes_to_fix", []):
        if item["node_id"] in ordered_ids:
            per_node.setdefault(item["node_id"], []).append(f"[AUDITOR] {item['reason']}")
    return per_node, global_issues


# ---------------------------------------------------------------- phase 1
phase("1. Parallel module authoring")
log(f"Authoring {len(blueprint)} module(s) for '{args['title']}'")

authored = await parallel(
    blueprint,
    lambda stub: run_agent(author_prompt(stub), NODE_SCHEMA, f"Author {stub['id']}", AUTHOR_MODEL),
)
failed = [stub["id"] for stub, mod in zip(blueprint, authored) if mod is None]
if failed:
    raise RuntimeError(f"Authoring failed after retry for: {failed}. Rerun the workflow for these nodes.")
modules = {mod["id"]: mod for mod in authored}
missing_ids = [mid for mid in ordered_ids if mid not in modules]
if missing_ids:
    raise RuntimeError(f"Authors returned unexpected ids; missing: {missing_ids}")

# ---------------------------------------------------------------- phase 2
build_log = []
converged = False
remaining = {}
unresolved_global = []

for iteration in range(MAX_ITERS + 1):
    phase(f"2.{iteration} Evaluate" if iteration == 0 else f"2.{iteration} Refine and re-evaluate")
    curriculum = assemble(modules)
    det_report = run_script("validate_curriculum.py", curriculum)
    url_report = run_script("check_references.py", curriculum) if CHECK_URLS else None

    audit = None
    if det_report["passed"] and not (url_report or {}).get("dead"):
        # Deterministic checks are clean, so the auditor only spends tokens on judgement calls.
        audit = await run_agent(audit_prompt(curriculum, det_report, url_report), AUDIT_SCHEMA, "Curriculum Auditor", AUDITOR_MODEL)
        if audit is None:
            raise RuntimeError("Auditor failed after retry; refusing to report convergence without an audit.")

    remaining, unresolved_global = issues_by_node(det_report, url_report, audit)
    converged = det_report["passed"] and not unresolved_global and audit is not None and audit["passed"] and not remaining
    entry = {
        "iteration": iteration,
        "validator_errors": len(det_report["errors"]),
        "validator_warnings": len(det_report["warnings"]),
        "url_counts": (url_report or {}).get("counts"),
        "auditor_ran": audit is not None,
        "auditor_passed": audit["passed"] if audit else None,
        "flagged": {nid: reasons for nid, reasons in remaining.items()},
        "unattributed": unresolved_global,
        "revised_nodes": [],
        "revision_failures": [],
    }
    build_log.append(entry)
    log(f"Iteration {iteration}: errors={entry['validator_errors']} flagged={sorted(remaining)} converged={converged}")

    if converged or iteration == MAX_ITERS or not remaining:
        break

    revised = await parallel(
        sorted(remaining),
        lambda nid: run_agent(revise_prompt(modules[nid], remaining[nid]), NODE_SCHEMA, f"Revise {nid} (round {iteration + 1})", AUTHOR_MODEL),
    )
    for nid, new_module in zip(sorted(remaining), revised):
        if new_module is None or new_module["id"] != nid:
            entry["revision_failures"].append(nid)
        else:
            modules[nid] = new_module
            entry["revised_nodes"].append(nid)

# ---------------------------------------------------------------- outputs
OUT_DIR.mkdir(parents=True, exist_ok=True)
draft_path = OUT_DIR / "curriculum.draft.json"
log_path = OUT_DIR / "build-log.json"
draft_path.write_text(json.dumps(assemble(modules), ensure_ascii=False, indent=2), encoding="utf-8")
log_path.write_text(json.dumps({"converged": converged, "iterations": build_log}, ensure_ascii=False, indent=2), encoding="utf-8")

print(json.dumps(
    {
        "converged": converged,
        "evaluations": len(build_log),
        "draft": str(draft_path),
        "build_log": str(log_path),
        "still_flagged": remaining,
        "unattributed_issues": unresolved_global,
    },
    ensure_ascii=False,
    indent=2,
))
