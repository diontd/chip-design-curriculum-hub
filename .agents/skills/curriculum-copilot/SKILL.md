---
name: curriculum-copilot
description: >-
  Use this skill whenever the user wants to design a new specialization or skill-mastery curriculum, restructure an existing curriculum, or compile curriculum data into the Web App Hub (`curricula/<slug>/curriculum.json` and `curricula/manifest.json`). Guides the 4-stage Co-Pilot workflow with interactive checkpoints (`ask_question` + open questions), DAG skill tree mapping, `run_workflow` parallel module generation, and JSON validation.
---

# Curriculum Copilot

Orkestrator utama untuk merancang kurikulum masteri secara **Co-Pilot** (kolaboratif di setiap gerbang keputusan, terotomasi pada penulisan modul paralel dan audit).

Ikuti aturan wajib pada `AGENTS.md` dan gunakan kontrak data di [schema.md](./references/schema.md).

---

## Alur Kerja 4 Tahap (Wajib Berurutan)

### Tahap 1: Discovery & Framing (Checkpoint 1)
1. Baca niat awal user (bidang/spesialisasi yang ingin dikuasai).
2. Ajukan pertanyaan kalibrasi menggunakan **kombinasi**:
   - **`ask_question` (pilihan ganda interaktif):** level awal (*entry baseline*), fokus cabang spesialisasi, intensitas waktu belajar, dan target kedalaman (*compact* vs *deep mastery*).
   - **1–2 pertanyaan terbuka di chat:** alat/lab/instrumen yang tersedia saat ini dan wujud proyek akhir (*capstone*) impian user.
3. Susun ringkasan **Mastery Spec** (`target_output`, `real_world_constraints`, `entry_baseline`, `non_goals`) dan minta persetujuan user sebelum lanjut ke Tahap 2.

### Tahap 2: Skill Deconstruction & DAG (Checkpoint 2)
1. Aktifkan skill `pedagogy-psychology` untuk merancang struktur progresi.
2. Pecah skill menuju *Capstone* menjadi **6–12 node** (terbagi dalam 3–4 *tier milestone* adaptif) yang menyeimbangkan 3 dimensi: `mental_model`, `mechanics`, dan `judgment`.
3. Susun `prerequisites` sebagai **DAG (Directed Acyclic Graph)** tanpa siklus dan tanpa *orphan node*.
4. Terapkan **Cognitive Load Budget** dan **Anti-Jump Scaffolding** (sisipkan *Bridge Node* bila transisi antar prasyarat terlalu curam untuk sesi 40 menit/hari).
5. Presentasikan peta *Skill Tree* (gunakan diagram Mermaid `flowchart TD` + tabel ringkas tier/beban kognitif), lalu lakukan **Checkpoint 2** memakai `ask_question` + 1–2 pertanyaan terbuka untuk mengunci node sebelum penulisan konten.

### Tahap 3: Parallel Authoring & Autonomous Audit Loop (Otomasi -> Checkpoint 3)
1. **Jika jumlah node < 4:** Tulis isi tiap node mengikuti skill `module-craft`, simpan sebagai draf, lalu ulangi siklus *validator -> perbaikan* (maksimal 3 putaran) sebelum menampilkan hasil ke user.
2. **Jika jumlah node >= 4:** Jalankan [build_modules_workflow.py](./scripts/build_modules_workflow.py) lewat `run_workflow`. Isi `Args` dari keputusan Checkpoint 1-2: `slug`, `title`, `domain`, `learner_profile`, `mastery_spec`, `tiers`, `nodes_blueprint` (opsional: `learner_context`, `max_iterations`, `check_urls`, `author_model`, `auditor_model`, `output_dir`). Docstring skrip menjelaskan tiap argumen.
   - **Phase 1:** 1 agen per node menulis modul. Skema keluaran agen diambil langsung dari [curriculum.schema.json](./references/curriculum.schema.json), jadi bentuk salah ditolak sejak awal. Satu agen yang gagal diulang sekali dan tidak membatalkan batch.
   - **Phase 2 (loop otomatis, tanpa interupsi user, default 3 putaran revisi):** tiap putaran menjalankan `validate_curriculum.py` dan `check_references.py` pada kurikulum utuh. Auditor LLM (default model berbeda dari penulis) baru dipanggil setelah cek deterministik bersih, dan hanya menilai hal yang tidak bisa dicek skrip. Node yang ditandai direvisi paralel dengan alasan temuan yang spesifik.
   - **Keluaran:** `curricula/<slug>/curriculum.draft.json` dan `build-log.json` (temuan, node yang direvisi, dan status tiap putaran). Workflow tidak pernah menulis `curriculum.json`.
3. Baca `converged` pada ringkasan. Jika `false`, jangan diam-diam lanjut: laporkan `still_flagged` dan `unattributed_issues` ke user pada Checkpoint 3.
4. Tampilkan **1 sampel modul lengkap + ringkasan referensi + ringkasan `build-log.json`** (apa yang diperbaiki otomatis) pada **Checkpoint 3** memakai `ask_question` + 1 pertanyaan terbuka.

### Tahap 4: Kompilasi & Validasi ke Web App Hub
1. Setelah Checkpoint 3 disetujui, salin draf yang disetujui menjadi `curricula/<slug>/curriculum.json` (terapkan revisi dari user bila ada).
2. Jalankan validator (lihat [schema.md](./references/schema.md) untuk semua perintah):
   ```powershell
   python ".agents/skills/curriculum-copilot/scripts/validate_curriculum.py" "curricula/<slug>/curriculum.json"
   python ".agents/skills/curriculum-copilot/scripts/check_references.py" "curricula/<slug>/curriculum.json"
   ```
3. Perbaiki seluruh error hingga validator keluar dengan kode `0`. Referensi berstatus `dead` harus diganti; yang `inconclusive` atau `ok_title_mismatch` harus dilihat manual atau ditandai `verified: false`.
4. Daftarkan atau perbarui entri di `curricula/manifest.json` (`node_count` dan `estimated_hours` harus cocok dengan file) dan buat kerangka `progress.json` bila belum ada. Lalu jalankan `validate_curriculum.py --manifest curricula/manifest.json`.

### Perawatan skrip
Setelah mengubah validator, checker, skema, atau workflow, jalankan `python -m unittest discover -s .agents/skills/curriculum-copilot/tests`. Semua tes harus lolos.
