"""Builders for a valid sample curriculum (domain: jazz guitar comping) used by the test suite.

The content is test data, not a vetted syllabus: resources are marked verified=false on purpose.
"""

from __future__ import annotations

import copy

BOOK = {
    "title": "The Jazz Theory Book",
    "type": "book",
    "author": "Mark Levine",
    "note": "Referensi voicing dan progresi ii-V-I.",
    "verified": False,
}
TOOL = {
    "title": "iReal Pro",
    "type": "tool",
    "url": "https://www.irealpro.com/",
    "note": "Backing track dengan tempo yang bisa diatur.",
    "verified": False,
}


def _node(nid, tier, title, summary, prereqs, dims, load, concepts, sessions, hours, concept_list, takeaway,
          drills, project, gates, resources, capstone=False):
    return {
        "id": nid,
        "tier_id": tier,
        "title": title,
        "summary": summary,
        "prerequisites": prereqs,
        "dimensions": dims,
        "is_capstone": capstone,
        "pedagogy": {
            "cognitive_load": load,
            "new_concepts_count": concepts,
            "estimated_hours": hours,
            "session_minutes": 40,
            "sessions_count": sessions,
        },
        "theory": {"core_concepts": concept_list, "key_takeaway": takeaway},
        "drills": [
            {"id": f"{nid}-D{i}", "title": t, "instructions": ins, "duration_minutes": mins, **({"spaced_review_of": rev} if rev else {})}
            for i, (t, ins, mins, rev) in enumerate(drills, start=1)
        ],
        "mini_project": project,
        "mastery_gates": [{"id": f"{nid}-G{i}", "criterion": c} for i, c in enumerate(gates, start=1)],
        "resources": copy.deepcopy(resources),
    }


def make_valid_curriculum() -> dict:
    nodes = [
        _node(
            "M01", "T1", "Voicing Dominan-7 Tiga Senar",
            "Menguasai bentuk voicing C7, F7, G7 pada senar 4-3-2 sebagai dasar comping.",
            [], ["mechanics", "mental_model"], "ringan", 2, 2, 1.3,
            ["Shell voicing: root, 3rd, 7th", "Posisi 4-3-2 di fretboard"],
            "Tiga nada (root, 3rd, 7th) cukup untuk mengidentifikasi sebuah akor dominan.",
            [("Bentuk C7 dan F7", "Mainkan C7 lalu F7 secara bergantian, 8 kali, pastikan ketiga senar berbunyi jernih.", 20, None),
             ("Pindah ke G7", "Tambahkan G7 sehingga urutannya C7-F7-G7, ulangi 6 kali tanpa melihat fretboard.", 20, None)],
            {"title": "Satu putaran C7-F7-G7", "description": "Mainkan putaran C7-F7-G7 dua kali dengan metronom pelan dan rekam ponsel.",
             "constraints": ["Gunakan hanya senar 4-3-2"]},
            ["Memainkan C7-F7-G7 berturut-turut pada 60 BPM selama 2 putaran tanpa satu pun senar mati."],
            [BOOK],
        ),
        _node(
            "M02", "T1", "Ritme Charleston dan Peredaman Tangan Kiri",
            "Menggabungkan pola ritme Charleston dengan peredaman cepat agar voicing terdengar pendek dan bersih.",
            ["M01"], ["mechanics"], "ringan", 2, 2, 1.3,
            ["Pola ritme Charleston (1, 2-and)", "Peredaman dengan mengendurkan tekanan jari"],
            "Comping jazz terdengar karena jarak antar akor, bukan karena kerapatan nada.",
            [("Charleston satu akor", "Mainkan pola Charleston pada C7 selama 3 menit pada 70 BPM dengan metronom.", 20, None),
             ("Charleston tiga akor", "Terapkan pola Charleston pada C7-F7-G7, 4 putaran penuh tanpa berhenti.", 20, None)],
            {"title": "Rekaman comping 16 bar", "description": "Rekam 16 bar comping Charleston pada putaran C7-F7-G7 lalu dengarkan ulang timing-nya.",
             "constraints": ["Tempo 70 BPM"]},
            ["Mengulang 16 bar Charleston pada 70 BPM dengan penyimpangan ketukan di bawah 50 ms pada rekaman."],
            [TOOL],
        ),
        _node(
            "M03", "T2", "Voice Leading ii-V-I",
            "Menghubungkan akor Dm7, G7, Cmaj7 dengan perpindahan jari seminimal mungkin.",
            ["M02"], ["mental_model", "mechanics"], "sedang", 3, 3, 2.0,
            ["Nada penghubung 3rd ke 7th", "Voicing Dm7 dan Cmaj7 senar 4-3-2", "Perpindahan satu fret antar akor"],
            "Nada ke-7 sebuah akor menjadi nada ke-3 akor berikutnya pada siklus quint.",
            [("Pemanasan voicing lama", "Ulangi Charleston C7-F7-G7 pada 70 BPM selama 5 menit sebelum materi baru.", 10, ["M01"]),
             ("Hubungkan ii-V-I", "Mainkan Dm7-G7-Cmaj7 dengan Charleston, 10 putaran, hanya satu jari boleh berpindah lebih dari dua fret.", 30, None)],
            {"title": "ii-V-I dalam tiga kunci", "description": "Mainkan ii-V-I dalam kunci C, F, dan Bb secara berurutan tanpa jeda.",
             "constraints": ["Gunakan voicing senar 4-3-2"]},
            ["Memainkan ii-V-I di kunci C, F, dan Bb tanpa berhenti pada 80 BPM sebanyak 2 putaran penuh."],
            [BOOK],
        ),
        _node(
            "M04", "T2", "Comping Mengikuti Backing Track",
            "Mempertahankan ritme comping stabil saat tempo backing track dinaikkan bertahap.",
            ["M02"], ["mechanics", "judgment"], "sedang", 2, 3, 2.0,
            ["Mengunci ritme pada kick dan hi-hat backing track", "Menaikkan tempo bertahap"],
            "Ritme yang stabil di tempo lambat lebih berharga daripada ritme goyah di tempo cepat.",
            [("Charleston dengan klik", "Ulangi Charleston dari M02 selama 5 menit lalu lanjutkan ke backing track 80 BPM selama 15 menit.", 25, ["M02"]),
             ("Naikkan 5 BPM", "Naikkan tempo 5 BPM setiap 2 menit dari 80 sampai 100 BPM dan catat tempo tempat ritme mulai goyah.", 30, None)],
            {"title": "Satu lagu pendek bersama backing track", "description": "Comping satu lagu blues 12 bar sebanyak 3 kali bersama backing track pada 90 BPM.",
             "constraints": ["Tanpa menghentikan rekaman di tengah"]},
            ["Comping 12 bar blues sebanyak 3 putaran pada 90 BPM bersama backing track tanpa keluar dari ketukan lebih dari 2 kali."],
            [TOOL],
        ),
        _node(
            "M05", "T3", "Comping Blues Jazz 12 Bar",
            "Menyusun comping 12 bar blues dengan variasi ritme dan voicing dari materi sebelumnya.",
            ["M03", "M04"], ["judgment", "mechanics"], "sedang", 2, 3, 2.0,
            ["Struktur 12 bar blues jazz", "Variasi ritme antar chorus"],
            "Variasi kecil di tiap chorus menjaga comping tetap hidup tanpa mengganggu solois.",
            [("Ulang ii-V-I", "Mainkan ulang ii-V-I di tiga kunci dari M03 selama 8 menit sebagai pemanasan.", 10, ["M03"]),
             ("Satu chorus penuh", "Comping satu chorus 12 bar pada 90 BPM dengan dua variasi ritme berbeda.", 30, None)],
            {"title": "Dua chorus blues", "description": "Rekam dua chorus blues dengan variasi berbeda di tiap chorus lalu bandingkan keduanya.",
             "constraints": ["Gunakan hanya voicing dari M01 dan M03"]},
            ["Menyelesaikan 2 chorus blues 12 bar pada 100 BPM dengan minimal 3 perubahan ritme yang disengaja terdengar di rekaman."],
            [BOOK],
        ),
        _node(
            "M06", "T3", "Capstone: Comping Satu Standar Jazz",
            "Comping satu chorus standar jazz penuh dengan perubahan akor cepat dan rekaman akhir.",
            ["M05"], ["judgment"], "berat", 1, 4, 2.7,
            ["Menyeimbangkan kerapatan dan ruang pada perubahan akor cepat"],
            "Comping yang baik membuat solois terdengar lebih baik tanpa menarik perhatian pada dirinya sendiri.",
            [("Pemanasan blues", "Mainkan satu chorus blues dari M05 sebagai pemanasan pada 100 BPM.", 10, ["M03"]),
             ("Satu chorus standar", "Comping satu chorus standar jazz yang dipilih pada 110 BPM bersama backing track.", 35, None)],
            {"title": "Rekaman capstone", "description": "Rekam satu chorus standar jazz penuh dan evaluasi terhadap checklist gate.",
             "constraints": ["Rekaman satu take tanpa edit"]},
            ["Merekam satu chorus standar jazz (32 bar) pada 110 BPM dalam satu take dengan maksimal 3 kesalahan akor."],
            [TOOL, BOOK],
            capstone=True,
        ),
    ]
    return {
        "schema_version": "1.0",
        "slug": "jazz-comping-sample",
        "title": "Jazz Guitar Comping (data uji)",
        "domain": "Musik",
        "updated_at": "2026-12-02",
        "learner_profile": {"daily_session_minutes": 40, "workday_context": "Kerja 8 jam, sesi belajar 40 menit per hari"},
        "mastery_spec": {
            "target_output": "Merekam comping satu chorus standar jazz 32 bar pada 110 BPM dalam satu take.",
            "real_world_constraints": ["Satu take tanpa edit", "Tempo 110 BPM"],
            "entry_baseline": ["Mampu memainkan akor barre dasar", "Memegang metronom"],
            "non_goals": ["Sweep picking", "Fingerstyle klasik", "Notasi orkestrasi"],
        },
        "tiers": [
            {"id": "T1", "order": 1, "name": "Foundation", "description": "Voicing dan ritme dasar comping"},
            {"id": "T2", "order": 2, "name": "Fluency", "description": "Voice leading dan stabilitas tempo"},
            {"id": "T3", "order": 3, "name": "Integration", "description": "Chorus penuh dan capstone"},
        ],
        "nodes": nodes,
    }


def clone(data: dict) -> dict:
    return copy.deepcopy(data)


def node_by_id(data: dict, nid: str) -> dict:
    return next(n for n in data["nodes"] if n["id"] == nid)
