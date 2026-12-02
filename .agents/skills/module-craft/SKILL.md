---
name: module-craft
description: >-
  Use this skill when authoring, expanding, or refining the contents of one or more curriculum nodes (`theory`, `drills`, `mini_project`, `mastery_gates`, and verified `resources`). Enforces Just-in-Time theory, 40-minute isolated drills, objective Pass/Fail mastery gates, strict non-goals exclusion, and web-verified resource curation.
---

# Module Craft

Standar penulisan isi setiap node modul agar tajam, dapat langsung dieksekusi dalam sesi 40 menit, dan bebas dari materi pengisi (*fluff*).

Ikuti kontrak skema pada [schema.md](../curriculum-copilot/references/schema.md) dan prinsip beban kognitif dari skill `pedagogy-psychology`.

---

## 1. Struktur Isi per Node

1. **`theory` (*Just-in-Time*):**
   - Tulis `core_concepts` maksimal 3 poin yang **langsung dipakai** di *drills* dan *mini_project* node ini.
   - `key_takeaway`: 1 kalimat padat yang merangkum hukum/prinsip kerja utama node tersebut.
2. **`drills` (*Deliberate Practice*):**
   - Buat 2–4 *drill* atomik dengan `duration_minutes` masing-masing 15–40 menit.
   - Setiap *drill* harus punya instruksi spesifik (*actionable verb* + parameter terukur + cara melihat kesalahan sendiri).
   - Untuk node `T2+`, sertakan minimal 1 *drill* berlabel `spaced_review_of` untuk menyegarkan keterampilan prasyarat.
3. **`mini_project`:**
   - Satu tugas integrasi mini yang menggabungkan `theory` + `drills` menjadi artefak kecil nyata.
   - Pecah langkah atau sertakan `constraints` yang realistis dan dapat dicicil dalam sesi 40 menit.
4. **`mastery_gates` (*Objective Pass/Fail Criteria*):**
   - Minimal 1–3 kriteria yang **dapat diamati dan diukur** (angka, waktu, tempo, batas error, atau hasil uji alat).
   - **Dilarang keras** memulai kriteria dengan kata pasif seperti: *"Memahami..."*, *"Mengerti..."*, *"Membaca..."*, *"Menonton..."*, atau *"Tahu cara..."*.
   - Contoh benar: *"Merekam progresi ii-V-I bersih di 110 BPM dalam 1 take tanpa slip ketukan."*

---

## 2. Kurasi Referensi (Mix & Zero-Hallucination)

- **Prioritas Mix:** Gabungkan buku standar industri yang terbukti kuat dengan sumber online yang tajam (dokumentasi resmi, *application notes/datasheet*, artikel teknis, video demonstrasi, atau simulator).
- **Wajib Verifikasi (`search_web`):**
  - Verifikasi judul buku, penulis, kode datasheet, atau URL lewat `search_web` sebelum menaruh `verified: true`.
  - Jika sebuah sumber belum sempat diverifikasi atau hanya tersedia secara offline/eksternal, tandai eksplisit `verified: false` dan **jangan mengarang URL**.

---

## 3. Pagar Skop (`non_goals`) dan Aturan yang Dicek Skrip

- Sebelum menyelesaikan penulisan node, baca kembali `mastery_spec.non_goals`. Hapus setiap istilah, *drill*, atau referensi yang menyentuh topik di luar skop, termasuk di `note` referensi. Validator menolak frasa non-goal yang muncul di teks node mana pun.
- Validator juga menolak (jangan menunggu auditor): lebih dari 3 konsep baru, drill lebih panjang dari sesi, total menit drill melebihi `sessions_count x session_minutes`, gate pasif tanpa angka, ID yang tidak berawalan ID node, `spaced_review_of` yang menunjuk node bukan leluhur, dan resource non-buku tanpa `url`.
- Tulis gate dengan angka atau ambang (tempo, durasi, jumlah percobaan, toleransi) agar tidak memicu peringatan `GATE_NO_THRESHOLD`.
- Skema lengkap: [curriculum.schema.json](../curriculum-copilot/references/curriculum.schema.json). Field di luar skema ditolak.
