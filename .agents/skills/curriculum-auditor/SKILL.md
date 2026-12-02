---
name: curriculum-auditor
description: >-
  Use this skill to audit a draft or existing curriculum for DAG integrity, non-goal leakage, cognitive load jumps between prerequisites, passive mastery gates, or unverified resources—or when re-calibrating a curriculum because the learner hit a bottleneck or difficulty cliff.
---

# Curriculum Auditor

Pemeriksa kualitas dan kalibrator kurikulum, baik sebelum rilis ke Web App Hub maupun saat user meminta penyesuaian karena merasa suatu modul terlalu berat.

Prinsip kerja: **skrip menilai hal yang bisa dihitung, auditor menilai hal yang butuh penilaian.** Jangan menebak ulang hal yang sudah diputuskan skrip.

---

## 1. Audit Pra-Rilis

### Langkah A: Bukti deterministik (selalu jalankan lebih dulu)
```powershell
python ".agents/skills/curriculum-copilot/scripts/validate_curriculum.py" "<curriculum.json>" --json
python ".agents/skills/curriculum-copilot/scripts/check_references.py" "<curriculum.json>" --json
```
Skrip ini sudah menangani: skema, DAG (siklus, orphan, capstone, urutan tier), duplikasi ID, kebocoran `non_goals` berbasis frasa, gate pasif/tanpa ambang, konsistensi durasi, referensi `spaced_review_of`, dan status HTTP URL. Jika ada `FAIL`/error, laporkan itu dulu dan jangan lanjut menilai konten.

### Langkah B: Penilaian yang tidak bisa diotomasi
Setelah skrip bersih, periksa 5 hal ini dan beri alasan yang bisa ditindaklanjuti per node:
1. **Validitas gate:** apakah kriteria benar-benar mengukur keterampilan yang diklaim, dan bisa dicapai pembelajar dengan alat yang dimilikinya.
2. **Jurang kesulitan nyata:** apakah ada lompatan antara prasyarat dan node turunannya yang tidak tertangkap angka (konsep baru yang menumpuk, asumsi pengetahuan yang belum diajarkan).
3. **Kecocokan drill dan referensi:** apakah drill melatih apa yang dijanjikan `theory`, dan apakah referensi memang membahasnya.
4. **Kebocoran `non_goals` semantik:** topik terlarang dengan istilah lain yang tidak cocok dengan pencarian frasa.
5. **Referensi yang terlihat karangan:** judul, penulis, atau URL yang tidak dikenali. `ok_title_mismatch` dan `inconclusive` dari checker perlu dilihat manual.

Peringatan skrip (`WARN`) bukan error, tetapi perlu dipertimbangkan: `COGNITIVE_JUMP`, `HOURS_MISMATCH`, `GATE_NO_THRESHOLD`, `NON_GOAL_POSSIBLE`, `SPACED_REVIEW_MISSING`, `QUICK_WIN`.

---

## 2. Protokol Kalibrasi Ulang (Saat User Stuck / Overwhelmed)

Jika user melaporkan bahwa suatu node di kurikulum yang sedang dijalani terasa terlalu melompat:

1. **Jangan hapus atau ubah `id` node yang sudah ada** (agar `progress.json` user tetap sinkron).
2. Pecah beban dengan menyisipkan node jembatan baru (misal `M03B` dengan `prerequisites: ["M02"]`, lalu perbarui `prerequisites` pada `M03` menjadi `["M03B"]`). ID drill dan gate node baru harus berawalan `M03B-D` dan `M03B-G`.
3. Validasi ulang, termasuk kompatibilitas progres:
   ```powershell
   python ".agents/skills/curriculum-copilot/scripts/validate_curriculum.py" "curricula/<slug>/curriculum.json" --progress "curricula/<slug>/progress.json"
   ```
   Peringatan `PROGRESS_STALE_ID` berarti ada ID di `progress.json` yang tidak lagi ada di kurikulum.
4. Perbarui `node_count` dan `estimated_hours` di `curricula/manifest.json`, lalu jalankan `validate_curriculum.py --manifest`.
