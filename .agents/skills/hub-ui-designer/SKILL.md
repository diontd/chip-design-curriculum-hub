---
name: hub-ui-designer
description: >-
  Use this skill when building, restyling, or iterating on the Multi-Curriculum Web App Hub (`app/`) from a user-provided UI design reference (screenshot, image, mockup, URL, or style notes). Extracts visual tokens and layout patterns from the reference and adapts them faithfully to the Curriculum Hub's data contract (`schema.md`) and interactive features.
---

# Hub UI Designer (Reference-Driven)

Skill ini memandu agen menerjemahkan **referensi desain UI dari user** (gambar/screenshot, mockup, HTML/CSS, atau deskripsi gaya) menjadi implementasi **Multi-Curriculum Web App Hub (`app/`)** yang konsisten secara visual sekaligus terikat penuh pada kontrak data [schema.md](../curriculum-copilot/references/schema.md).

---

## 1. Protokol Ekstraksi Referensi Desain

Saat user memberikan referensi UI, lakukan analisis sebelum menulis kode:

1. **Identifikasi *Visual Thesis*:** Rumuskan karakter desain referensi dalam 1 kalimat tegas (misal: *"editorial warm-paper workspace with crisp hairline borders"* atau *"high-density dark tactical console with subtle status pills"*).
2. **Ekstrak *Design Tokens* dari Referensi:**
   - **Surface & Background:** Warna kanvas utama, panel/sidebar, kartu (*card*), dan kontras elevasi (*flat hairline* vs *soft shadow*).
   - **Color & Status Semantics:** Warna aksen utama (*primary*), teks utama/sekunder, serta pemetaan warna status node (`locked`, `ready / what's next`, `in_progress`, `mastered`) dan indikator `cognitive_load` (`ringan`, `sedang`, `berat`) yang harmonis dengan palet referensi.
   - **Typography & Density:** Pasangan font (*sans/serif/mono*), skala ukuran judul vs isi, serta kepadatan spasi (*spacious editorial* vs *compact operational*).
   - **Geometry & Motion:** Kelengkungan sudut (*border-radius*), gaya garis batas, dan gaya transisi interaktif.
3. **Adaptasi Fungsional (Mendekati Gaya, Bukan Menyalin Buta):**
   - Pertahankan *look & feel*, hierarki navigasi, dan komposisi dari referensi, tetapi sesuaikan komponennya agar melayani alur belajar nyata di Web App Hub.

---

## 2. Komponen Wajib Web App Hub (`app/`)

Apa pun gaya visual referensinya, antarmuka `app/` wajib mengakomodasi fitur-fitur berikut tanpa menghilangkan fungsionalitas inti:

1. **Multi-Curriculum Switcher:** Memuat daftar dari `curricula/manifest.json` dan berpindah antar kurikulum (`curricula/<slug>/curriculum.json`) tanpa reload yang membingungkan.
2. **"What's Next" Active Guide:** Sorotan otomatis 1–3 node berstatus **Ready** (semua `prerequisites` sudah selesai) beserta label `cognitive_load` dan `session_minutes` agar user langsung tahu apa yang cocok dikerjakan dalam sesi 40 menit hari ini.
3. **Interactive Dependency Map / Roadmap:** Menampilkan alur tier (`T1`–`T4`) dan ketergantungan antar node secara visual/klikabel dengan status terhitung otomatis:
   - `locked`: ada prasyarat yang *Mastery Gate*-nya belum lengkap.
   - `ready`: semua prasyarat selesai, siap dipelajari.
   - `in_progress`: minimal 1 *drill* atau *gate* sudah tercentang.
   - `mastered`: seluruh `mastery_gates` node telah tercentang.
4. **Node Inspector (Panel/Drawer Detail):** Menampilkan saat node diklik:
   - Ringkasan, dimensi (`mental_model`, `mechanics`, `judgment`), info beban kognitif & estimasi sesi (`pedagogy`).
   - **Theory** (*core concepts* & *key takeaway*).
   - **Drills** (checkbox interaktif + label durasi & `spaced_review_of`).
   - **Mini-Project** & **Mastery Gates** (checkbox Pass/Fail objektif yang menentukan kelulusan node).
   - **Verified Resources** (badge tipe & status `verified`).
5. **Scope & Mastery Spec Modal/Tab:** Akses cepat untuk melihat `target_output`, `entry_baseline`, dan pagar `non_goals`.
6. **Progress Persistence:** Sinkronisasi otomatis ke server lokal (`progress.json`) dengan fallback `localStorage` + tombol **Export / Import Progress (`.json`)**.

---

## 3. Loop Iterasi Otomatis & Verifikasi Mandiri (Tanpa Interupsi User)

Saat membangun atau memperbarui `app/`, **wajib** memuat [ui-craft-antislop](../ui-craft-antislop/SKILL.md) dan menjalankan **Automated Build-Audit-Refine Loop** secara internal sebelum menyerahkan hasil ke user:

1. **Build / Refine:** Implementasikan `app/` berdasarkan *Visual Thesis*, *Design Tokens* referensi user, komponen wajib pada Bagian 2, dan aturan anti-slop di `ui-craft-antislop`.
2. **Inspect & Self-Audit (Maksimal 3 Iterasi Otomatis):**
   - Jalankan server lokal (`start-hub.py`) lalu periksa tampilan aktual pada viewport desktop dan mobile (memakai subagent `browser` bila tersedia) serta cek error konsol/interaksi.
   - Evaluasi hasilnya memakai **Rubrik Self-Audit 4 Dimensi** dari `ui-craft-antislop` (*Reference Fidelity & Anti-Slop*, *Spacing/Contrast*, *Responsive/State*, *Hub Completeness*).
3. **Auto-Fix Loop:** Selama masih ada temuan **Kritis** atau **Mayor**, perbaiki kode `app/` secara mandiri lalu ulangi inspeksi dan audit—**jangan berhenti meminta persetujuan user di tengah loop**.
4. **Serah Terima untuk Evaluasi:** Begitu seluruh cek Kritis/Mayor lolos (atau mencapai batas 3 iterasi dengan catatan tersisa yang transparan), baru sajikan hasil akhir beserta ringkasan token/perbaikan kepada user untuk dievaluasi dan dilanjutkan.
