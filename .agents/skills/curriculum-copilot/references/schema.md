# Curriculum Data Contract

Kontrak antara **Curriculum Copilot** dan **Web App Hub (`app/`)**. Sumber kebenaran struktur adalah file JSON Schema di folder ini; dokumen ini hanya ringkasan aturan dan contoh.

| File | Dipakai untuk |
|---|---|
| [curriculum.schema.json](./curriculum.schema.json) | `curricula/<slug>/curriculum.json` |
| [manifest.schema.json](./manifest.schema.json) | `curricula/manifest.json` |
| [progress.schema.json](./progress.schema.json) | `curricula/<slug>/progress.json` |

Contoh lengkap yang valid: [valid-sample.json](../tests/fixtures/valid-sample.json) (data uji, referensinya sengaja `verified: false`).

## Cara memvalidasi

```powershell
# Kurikulum (struktur, DAG, non_goals, gate terukur, durasi, tier, spaced review)
python ".agents/skills/curriculum-copilot/scripts/validate_curriculum.py" "curricula/<slug>/curriculum.json"
# Tambahkan --progress curricula/<slug>/progress.json untuk cek ID usang, --json untuk output mesin
# Manifest (file ada, slug unik, node_count cocok)
python ".agents/skills/curriculum-copilot/scripts/validate_curriculum.py" --manifest "curricula/manifest.json"
# Referensi (HTTP nyata, bukan klaim `verified`)
python ".agents/skills/curriculum-copilot/scripts/check_references.py" "curricula/<slug>/curriculum.json"
# Seluruh tes
python -m unittest discover -s ".agents/skills/curriculum-copilot/tests"
```

Exit code validator: `0` lolos (peringatan boleh), `1` ada error, `2` file tidak terbaca.

## Aturan penting (ditegakkan validator)

- **ID**: node `M01`/`M03B` (`^M[0-9]{2,3}[A-Z]?$`), drill `<node>-D<n>`, gate `<node>-G<n>`. Jangan ubah ID node yang sudah ada agar `progress.json` tetap sinkron.
- **Beban kognitif**: `new_concepts_count` 1-3 (di atas itu error), `cognitive_load` ∈ `ringan|sedang|berat`.
- **Waktu**: `session_minutes` ≤ `learner_profile.daily_session_minutes`; tiap drill ≤ `session_minutes`; total menit drill ≤ `sessions_count × session_minutes`; `estimated_hours` ≈ `sessions_count × session_minutes / 60` (selisih >30% jadi peringatan).
- **Mastery gate**: kata pasif (memahami, paham, membaca, menonton, know, read, ...) tanpa angka/ambang = error; tanpa angka sama sekali = peringatan.
- **`non_goals`**: frasa non-goal muncul di teks node mana pun (judul, teori, drill, proyek, gate, catatan referensi) = error; kata-katanya muncul terpisah = peringatan.
- **DAG**: tanpa siklus, tanpa prasyarat hilang, minimal satu `is_capstone`, setiap node punya jalur ke capstone, prasyarat tidak boleh berasal dari tier yang lebih akhir.
- **Spaced review**: `spaced_review_of` hanya boleh menunjuk node leluhur (prasyarat langsung/tidak langsung); node tier ≥ 2 sebaiknya punya minimal satu.
- **Resources**: tipe selain `book` wajib punya `url`; `verified: true` hanya bila benar-benar diperiksa. `check_references.py` melaporkan `dead` (404/410), `inconclusive` (diblokir/5xx), `unreachable` (offline), `ok_title_mismatch`, `ok_title_unchecked` (mis. PDF).

## Bentuk `manifest.json` dan `progress.json`

```json
{ "curricula": [ { "slug": "jazz-comping-sample", "title": "Jazz Guitar Comping", "domain": "Musik",
                   "node_count": 6, "estimated_hours": 11.3,
                   "path": "curricula/jazz-comping-sample/curriculum.json" } ] }
```

```json
{ "slug": "jazz-comping-sample", "completed_drills": ["M01-D1"], "completed_gates": ["M01-G1"],
  "active_node_id": "M02", "updated_at": "2026-12-02T23:00:00+07:00" }
```
