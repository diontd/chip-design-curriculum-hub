"""Runs build_modules_workflow.py unchanged against stub `agent`/`parallel` primitives.

The stubs return deterministic modules, so these tests prove the loop logic (what is flagged, what
is revised, when it stops, what gets written) without calling a real LLM.
"""

import ast
import asyncio
import contextlib
import io
import json
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent / "scripts"))

from sample_data import clone, make_valid_curriculum, node_by_id  # noqa: E402

WORKFLOW = HERE.parent / "scripts" / "build_modules_workflow.py"
ROOT = HERE.parents[3]  # workspace root (tests -> curriculum-copilot -> skills -> .agents -> root)


class PageHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        status = 200 if self.path == "/ok" else 404
        body = b"<html><head><title>iReal Pro</title></head></html>"
        self.send_response(status)
        self.send_header("Content-Type", "text/html")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


class StubPlatform:
    """Fake run_workflow primitives with scripted behaviour per agent role."""

    def __init__(self, base_url, sabotage=None, revise_fixes=True, audits=None, fail_author=None):
        self.base_url = base_url
        self.sabotage = sabotage or {}          # node id -> fn(node) applied at first authoring
        self.revise_fixes = revise_fixes
        self.audits = list(audits or [])        # scripted auditor replies, then default pass
        self.fail_author = fail_author
        self.calls = []                         # (role, model)
        self.schemas = []
        valid = make_valid_curriculum()
        for node in valid["nodes"]:
            for res in node["resources"]:
                if "url" in res:
                    res["url"] = f"{base_url}/ok"
        self.valid_nodes = {n["id"]: n for n in valid["nodes"]}
        self.valid = valid

    def agent(self, prompt=None, schema=None, role=None, type_name="self", workspace="inherit", model=None):
        self.calls.append((role, model))
        self.schemas.append(schema)
        return self._respond(role)

    async def _respond(self, role):
        if role.startswith("Author "):
            nid = role.split()[1]
            if nid == self.fail_author:
                raise RuntimeError("simulated agent crash")
            node = clone(self.valid_nodes[nid])
            if nid in self.sabotage:
                self.sabotage[nid](node)
            return node
        if role.startswith("Revise "):
            nid = role.split()[1]
            node = clone(self.valid_nodes[nid])
            if not self.revise_fixes:
                node["mastery_gates"][0]["criterion"] = "Memahami konsep ritme dengan baik sekali"
            return node
        if role == "Curriculum Auditor":
            return self.audits.pop(0) if self.audits else {"passed": True, "nodes_to_fix": [], "notes": []}
        raise AssertionError(f"unexpected role {role}")

    async def parallel(self, items, fn):
        return await asyncio.gather(*[fn(item) for item in items])


def run_workflow(platform, args):
    tree = ast.parse(WORKFLOW.read_text(encoding="utf-8"))
    func = ast.AsyncFunctionDef(
        name="_main",
        args=ast.arguments(posonlyargs=[], args=[], kwonlyargs=[], kw_defaults=[], defaults=[]),
        body=tree.body,
        decorator_list=[],
        type_params=[],
    )
    module = ast.Module(body=[func], type_ignores=[])
    ast.fix_missing_locations(module)
    logs = []
    namespace = {
        "args": args,
        "WORKSPACES": (str(ROOT),),
        "log": lambda *a: logs.append(" ".join(map(str, a))),
        "phase": lambda name: logs.append(f"PHASE {name}"),
        "agent": platform.agent,
        "parallel": platform.parallel,
    }
    exec(compile(module, str(WORKFLOW), "exec"), namespace)
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        asyncio.run(namespace["_main"]())
    return json.loads(out.getvalue()), logs


class WorkflowLoop(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = HTTPServer(("127.0.0.1", 0), PageHandler)
        cls.base = f"http://127.0.0.1:{cls.server.server_address[1]}"
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()

    def tearDown(self):
        self.tmp.cleanup()

    def args(self, platform, **extra):
        valid = platform.valid
        blueprint = [
            {k: n[k] for k in ("id", "tier_id", "title", "summary", "prerequisites", "dimensions", "is_capstone")}
            for n in valid["nodes"]
        ]
        base = {
            "slug": valid["slug"], "title": valid["title"], "domain": valid["domain"],
            "learner_profile": valid["learner_profile"], "mastery_spec": valid["mastery_spec"],
            "tiers": valid["tiers"], "nodes_blueprint": blueprint,
            "check_urls": False, "output_dir": self.tmp.name,
        }
        base.update(extra)
        return base

    def roles(self, platform, prefix):
        return [r for r, _ in platform.calls if r.startswith(prefix)]

    def test_converges_after_deterministic_findings_are_revised(self):
        platform = StubPlatform(self.base, sabotage={
            "M03": lambda n: n["mastery_gates"][0].update(criterion="Memahami konsep ii-V-I dengan baik sekali"),
            "M04": lambda n: n.update(summary="Mempertahankan ritme sambil latihan sweep picking di sela sesi"),
        })
        summary, _ = run_workflow(platform, self.args(platform))

        self.assertTrue(summary["converged"])
        self.assertEqual(summary["evaluations"], 2)
        self.assertEqual(sorted(self.roles(platform, "Revise")), ["Revise M03 (round 1)", "Revise M04 (round 1)"])
        self.assertEqual(self.roles(platform, "Curriculum Auditor"), ["Curriculum Auditor"], "auditor must only run once checks are clean")

        log = json.loads(Path(summary["build_log"]).read_text(encoding="utf-8"))
        first = log["iterations"][0]
        self.assertFalse(first["auditor_ran"])
        self.assertTrue(any("GATE_PASSIVE" in r for r in first["flagged"]["M03"]))
        self.assertTrue(any("NON_GOAL_LEAK" in r for r in first["flagged"]["M04"]))
        self.assertEqual(first["revised_nodes"], ["M03", "M04"])

        draft = json.loads(Path(summary["draft"]).read_text(encoding="utf-8"))
        import validate_curriculum as vc
        self.assertEqual(vc.validate_curriculum(draft)[0].errors, [])
        self.assertFalse((Path(self.tmp.name) / "curriculum.json").exists(), "workflow must never write the final file")

    def test_gives_up_honestly_when_revisions_do_not_help(self):
        platform = StubPlatform(self.base, revise_fixes=False, sabotage={
            "M03": lambda n: n["mastery_gates"][0].update(criterion="Memahami konsep ii-V-I dengan baik sekali"),
        })
        summary, _ = run_workflow(platform, self.args(platform, max_iterations=2))

        self.assertFalse(summary["converged"])
        self.assertEqual(summary["evaluations"], 3)
        self.assertIn("M03", summary["still_flagged"])
        self.assertEqual(self.roles(platform, "Curriculum Auditor"), [])
        self.assertTrue(Path(summary["draft"]).exists())

    def test_auditor_findings_drive_a_revision(self):
        platform = StubPlatform(self.base, audits=[
            {"passed": False, "nodes_to_fix": [{"node_id": "M05", "reason": "Gate tidak mengukur variasi ritme"}], "notes": []},
        ])
        summary, _ = run_workflow(platform, self.args(platform, auditor_model="pro", author_model="inherit"))

        self.assertTrue(summary["converged"])
        self.assertEqual(summary["evaluations"], 2)
        self.assertEqual(self.roles(platform, "Revise"), ["Revise M05 (round 1)"])
        models = dict(platform.calls)
        self.assertEqual(models["Curriculum Auditor"], "pro")
        self.assertEqual(models["Author M01"], "inherit")

    def test_dead_url_found_by_checker_triggers_revision(self):
        platform = StubPlatform(self.base, sabotage={
            "M02": lambda n: n["resources"][0].update(url=f"{self.base}/gone"),
        })
        summary, _ = run_workflow(platform, self.args(platform, check_urls=True))

        self.assertTrue(summary["converged"])
        log = json.loads(Path(summary["build_log"]).read_text(encoding="utf-8"))
        self.assertTrue(any("[URL]" in r for r in log["iterations"][0]["flagged"]["M02"]))
        self.assertEqual(log["iterations"][0]["url_counts"].get("dead"), 1)

    def test_agent_schema_is_the_strict_node_schema(self):
        platform = StubPlatform(self.base)
        run_workflow(platform, self.args(platform))
        author_schema = platform.schemas[0]
        self.assertIs(author_schema["additionalProperties"], False)
        self.assertIn("mastery_gates", author_schema["required"])
        self.assertEqual(author_schema["properties"]["pedagogy"]["properties"]["new_concepts_count"]["maximum"], 3)

    def test_author_failure_aborts_instead_of_building_a_partial_curriculum(self):
        platform = StubPlatform(self.base, fail_author="M02")
        with self.assertRaises(RuntimeError) as ctx:
            run_workflow(platform, self.args(platform))
        self.assertIn("M02", str(ctx.exception))
        self.assertEqual(self.roles(platform, "Author M02"), ["Author M02", "Author M02"], "one retry expected")

    def test_invalid_slug_is_rejected_before_any_file_access(self):
        platform = StubPlatform(self.base)
        with self.assertRaises(ValueError):
            run_workflow(platform, self.args(platform, slug="../escape"))


if __name__ == "__main__":
    unittest.main()
