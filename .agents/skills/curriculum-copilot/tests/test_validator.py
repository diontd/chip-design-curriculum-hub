"""Negative and positive tests for validate_curriculum.py. Run:
python -m unittest discover -s .agents/skills/curriculum-copilot/tests -v
"""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent / "scripts"))

import validate_curriculum as vc  # noqa: E402
from sample_data import clone, make_valid_curriculum, node_by_id  # noqa: E402

FIXTURE = HERE / "fixtures" / "valid-sample.json"
SCRIPT = HERE.parent / "scripts" / "validate_curriculum.py"


def codes(items):
    return {i["code"] for i in items}


def validate(data):
    rep, _ = vc.validate_curriculum(data)
    return rep


class ValidBaseline(unittest.TestCase):
    def test_valid_sample_has_no_errors_and_only_unverified_warnings(self):
        rep = validate(make_valid_curriculum())
        self.assertEqual(rep.errors, [])
        self.assertLessEqual(codes(rep.warnings), {"RESOURCE_UNVERIFIED"})

    def test_checked_in_fixture_matches_builder(self):
        self.assertEqual(json.loads(FIXTURE.read_text(encoding="utf-8")), make_valid_curriculum())


class StructuralErrors(unittest.TestCase):
    def assert_error(self, data, code, node_id=None):
        rep = validate(data)
        hits = [e for e in rep.errors if e["code"] == code]
        self.assertTrue(hits, f"expected {code}, got {[e['code'] for e in rep.errors]}")
        if node_id:
            self.assertTrue(any(node_id in e["node_ids"] for e in hits), f"{code} not attributed to {node_id}")

    def test_cycle(self):
        d = make_valid_curriculum()
        node_by_id(d, "M01")["prerequisites"] = ["M03"]
        self.assert_error(d, "CYCLE")

    def test_orphan_node(self):
        d = make_valid_curriculum()
        extra = clone(node_by_id(d, "M01"))
        extra["id"] = "M07"
        extra["prerequisites"] = ["M01"]
        for i, drill in enumerate(extra["drills"], start=1):
            drill["id"] = f"M07-D{i}"
        extra["mastery_gates"][0]["id"] = "M07-G1"
        d["nodes"].append(extra)
        self.assert_error(d, "ORPHAN", "M07")

    def test_no_capstone(self):
        d = make_valid_curriculum()
        node_by_id(d, "M06")["is_capstone"] = False
        self.assert_error(d, "NO_CAPSTONE")

    def test_missing_prerequisite(self):
        d = make_valid_curriculum()
        node_by_id(d, "M03")["prerequisites"] = ["M02", "M42"]
        self.assert_error(d, "PREREQ_MISSING", "M03")

    def test_duplicate_node_id(self):
        d = make_valid_curriculum()
        node_by_id(d, "M02")["id"] = "M01"
        self.assert_error(d, "DUP_ID")

    def test_schema_violation_is_attributed_to_node(self):
        d = make_valid_curriculum()
        node_by_id(d, "M03")["pedagogy"]["new_concepts_count"] = 5
        self.assert_error(d, "SCHEMA", "M03")

    def test_unexpected_field_rejected(self):
        d = make_valid_curriculum()
        node_by_id(d, "M01")["bonus"] = "x"
        self.assert_error(d, "SCHEMA", "M01")

    def test_unknown_tier(self):
        d = make_valid_curriculum()
        node_by_id(d, "M01")["tier_id"] = "T9"
        self.assert_error(d, "TIER_UNKNOWN", "M01")

    def test_tier_order_violation(self):
        d = make_valid_curriculum()
        node_by_id(d, "M02")["tier_id"] = "T3"
        self.assert_error(d, "TIER_ORDER", "M03")

    def test_drill_id_prefix(self):
        d = make_valid_curriculum()
        node_by_id(d, "M02")["drills"][0]["id"] = "M01-D9"
        self.assert_error(d, "ID_PREFIX", "M02")

    def test_non_book_resource_requires_url(self):
        d = make_valid_curriculum()
        del node_by_id(d, "M02")["resources"][0]["url"]
        self.assert_error(d, "RESOURCE_NO_URL", "M02")


class PedagogyAndScope(unittest.TestCase):
    def assert_error(self, data, code, node_id=None):
        rep = validate(data)
        hits = [e for e in rep.errors if e["code"] == code]
        self.assertTrue(hits, f"expected {code}, got {[e['code'] for e in rep.errors]}")
        if node_id:
            self.assertTrue(any(node_id in e["node_ids"] for e in hits))

    def assert_warning(self, data, code):
        rep = validate(data)
        self.assertEqual(rep.errors, [], rep.errors)
        self.assertIn(code, codes(rep.warnings))

    def test_passive_gate_without_threshold_is_error(self):
        d = make_valid_curriculum()
        node_by_id(d, "M02")["mastery_gates"][0]["criterion"] = "Memahami konsep ritme Charleston dengan baik"
        self.assert_error(d, "GATE_PASSIVE", "M02")

    def test_passive_gate_prefixed_by_filler_is_still_caught(self):
        d = make_valid_curriculum()
        node_by_id(d, "M02")["mastery_gates"][0]["criterion"] = "Pastikan sudah paham ritme Charleston dengan baik"
        self.assert_error(d, "GATE_PASSIVE", "M02")

    def test_passive_gate_with_number_is_only_warning(self):
        d = make_valid_curriculum()
        node_by_id(d, "M02")["mastery_gates"][0]["criterion"] = "Membaca notasi Charleston lalu memainkannya 8 kali tanpa salah"
        self.assert_warning(d, "GATE_PASSIVE_MIXED")

    def test_gate_without_threshold_is_warning(self):
        d = make_valid_curriculum()
        node_by_id(d, "M02")["mastery_gates"][0]["criterion"] = "Memainkan Charleston dengan bersih dan stabil di rekaman"
        self.assert_warning(d, "GATE_NO_THRESHOLD")

    def test_non_goal_phrase_leak_is_error(self):
        d = make_valid_curriculum()
        node_by_id(d, "M04")["summary"] = "Mempertahankan ritme sambil berlatih sweep picking di sela sesi"
        self.assert_error(d, "NON_GOAL_LEAK", "M04")

    def test_non_goal_leak_in_resource_note_is_caught(self):
        d = make_valid_curriculum()
        node_by_id(d, "M05")["resources"][0]["note"] = "Bab tentang Notasi Orkestrasi."
        self.assert_error(d, "NON_GOAL_LEAK", "M05")

    def test_non_goal_words_apart_is_warning(self):
        d = make_valid_curriculum()
        node_by_id(d, "M04")["summary"] = "Latihan picking ritme dan sweep tempo bertahap pada backing track"
        self.assert_warning(d, "NON_GOAL_POSSIBLE")

    def test_drill_longer_than_session(self):
        d = make_valid_curriculum()
        node_by_id(d, "M01")["drills"][0]["duration_minutes"] = 60
        self.assert_error(d, "DRILL_EXCEEDS_SESSION", "M01")

    def test_session_longer_than_daily_budget(self):
        d = make_valid_curriculum()
        d["learner_profile"]["daily_session_minutes"] = 30
        self.assert_error(d, "SESSION_EXCEEDS_DAILY", "M01")

    def test_drills_do_not_fit_planned_sessions(self):
        d = make_valid_curriculum()
        node = node_by_id(d, "M01")
        node["drills"][0]["duration_minutes"] = 40
        node["drills"][1]["duration_minutes"] = 40
        node["pedagogy"]["sessions_count"] = 1
        node["pedagogy"]["estimated_hours"] = 0.7
        self.assert_error(d, "DRILLS_DONT_FIT", "M01")

    def test_hours_mismatch_is_warning(self):
        d = make_valid_curriculum()
        node_by_id(d, "M03")["pedagogy"]["estimated_hours"] = 6.0
        self.assert_warning(d, "HOURS_MISMATCH")

    def test_cognitive_jump_is_warning(self):
        d = make_valid_curriculum()
        node_by_id(d, "M03")["pedagogy"]["cognitive_load"] = "berat"
        self.assert_warning(d, "COGNITIVE_JUMP")

    def test_spaced_review_unknown_target(self):
        d = make_valid_curriculum()
        node_by_id(d, "M03")["drills"][0]["spaced_review_of"] = ["M99"]
        self.assert_error(d, "SPACED_REVIEW_UNKNOWN", "M03")

    def test_spaced_review_of_non_ancestor(self):
        d = make_valid_curriculum()
        node_by_id(d, "M03")["drills"][0]["spaced_review_of"] = ["M05"]
        self.assert_error(d, "SPACED_REVIEW_NOT_PRIOR", "M03")

    def test_missing_spaced_review_in_later_tier_is_warning(self):
        d = make_valid_curriculum()
        del node_by_id(d, "M03")["drills"][0]["spaced_review_of"]
        self.assert_warning(d, "SPACED_REVIEW_MISSING")

    def test_quick_win_warning_for_slow_entry_node(self):
        d = make_valid_curriculum()
        node = node_by_id(d, "M01")
        node["pedagogy"]["sessions_count"] = 4
        node["pedagogy"]["estimated_hours"] = 2.7
        self.assert_warning(d, "QUICK_WIN")


class ManifestAndProgress(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        (self.root / "curricula" / "jazz-comping-sample").mkdir(parents=True)
        self.data = make_valid_curriculum()
        (self.root / "curricula" / "jazz-comping-sample" / "curriculum.json").write_text(json.dumps(self.data), encoding="utf-8")
        self.manifest_path = self.root / "curricula" / "manifest.json"

    def tearDown(self):
        self.tmp.cleanup()

    def entry(self, **override):
        base = {
            "slug": "jazz-comping-sample",
            "title": "Jazz",
            "domain": "Musik",
            "node_count": 6,
            "estimated_hours": 11.3,
            "path": "curricula/jazz-comping-sample/curriculum.json",
        }
        base.update(override)
        return base

    def run_manifest(self, entries):
        manifest = {"curricula": entries}
        self.manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
        return vc.validate_manifest(self.manifest_path, manifest)

    def test_valid_manifest(self):
        rep = self.run_manifest([self.entry()])
        self.assertEqual(rep.errors, [])

    def test_node_count_mismatch(self):
        self.assertIn("MANIFEST_NODE_COUNT", codes(self.run_manifest([self.entry(node_count=9)]).errors))

    def test_missing_file(self):
        self.assertIn("MANIFEST_MISSING_FILE", codes(self.run_manifest([self.entry(slug="ghost-entry", path="curricula/ghost/curriculum.json")]).errors))

    def test_duplicate_slug(self):
        self.assertIn("MANIFEST_DUP_SLUG", codes(self.run_manifest([self.entry(), self.entry()]).errors))

    def test_progress_with_stale_id_warns(self):
        progress = {"slug": "jazz-comping-sample", "completed_drills": ["M01-D1", "M01-D9"], "completed_gates": [], "active_node_id": "M02"}
        rep = vc.validate_progress(progress, self.data)
        self.assertEqual(rep.errors, [])
        self.assertIn("PROGRESS_STALE_ID", codes(rep.warnings))

    def test_progress_slug_mismatch(self):
        progress = {"slug": "other-skill", "completed_drills": [], "completed_gates": [], "active_node_id": None}
        self.assertIn("PROGRESS_SLUG", codes(vc.validate_progress(progress, self.data).errors))


class CommandLine(unittest.TestCase):
    def run_cli(self, *args):
        return subprocess.run([sys.executable, str(SCRIPT), *args], capture_output=True, text=True, encoding="utf-8")

    def test_exit_codes_and_json_output(self):
        ok = self.run_cli(str(FIXTURE), "--json")
        self.assertEqual(ok.returncode, 0, ok.stderr)
        self.assertTrue(json.loads(ok.stdout)["passed"])

        with tempfile.TemporaryDirectory() as tmp:
            broken = make_valid_curriculum()
            node_by_id(broken, "M01")["prerequisites"] = ["M03"]
            path = Path(tmp) / "broken.json"
            path.write_text(json.dumps(broken), encoding="utf-8")
            bad = self.run_cli(str(path), "--json")
            self.assertEqual(bad.returncode, 1)
            self.assertIn("CYCLE", codes(json.loads(bad.stdout)["errors"]))

        self.assertEqual(self.run_cli().returncode, 2)
        self.assertEqual(self.run_cli("does-not-exist.json").returncode, 2)


if __name__ == "__main__":
    unittest.main()
