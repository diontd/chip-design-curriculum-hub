---
name: ui-craft-antislop
description: >-
  Project-local UI/UX engineering and visual audit skill for the Web App Hub (`app/`). Enforces anti-slop design craft, real domain content, full interactive states, responsive layout integrity, and a 4-dimension self-audit rubric used in autonomous Build-Audit-Refine loops.
---

# UI Craft & Anti-Slop Standards

Skill lokal proyek untuk memastikan seluruh antarmuka **Web App Hub (`app/`)** tampil tajam, manusiawi, fungsional, dan bebas dari klise tampilan AI (*slop*).

---

## 1. Aturan Anti-Slop (Larangan Keras)

- **Dilarang Template Klise AI:** Tidak boleh menggunakan hero gradient ungu-indigo acak, 3 bento card dekoratif tanpa fungsi, *glow/blur blob* berlebihan, atau teks pengisi malas (*"Lorem Ipsum"*, *"Module Title Here"*).
- **Disiplin Warna & Chrome:** Gunakan maksimal 1 warna primer dominan + warna semantik status yang terkalibrasi (`locked`, `ready`, `in_progress`, `mastered`). Hindari *border* ganda atau *drop shadow* abu-abu kusam yang mengotori kanvas.
- **Satu Aksi Utama per Konteks:** Pastikan mata pengguna langsung menangkap aksi terpenting (di Web App Hub: panel *"What's Next"* dan checklist aktif), bukan bersaing dengan banyak tombol berwarna mencolok.
- **Konten Nyata:** Gunakan contoh data kurikulum asli dari `curricula/` untuk mengecek kepadatan teks panjang, judul modul teknis, dan daftar referensi.

---

## 2. Standar Eksekusi UI/UX & Responsif

1. **Hierarki Semantik & Tipografi:**
   - Gunakan elemen semantik HTML (`<header>`, `<main>`, `<nav>`, `<aside>`, `<article>`, `<button>`).
   - Batasi skala font ke 3–4 tingkat yang jelas (`H1`, `H2`, `Body`, `Caption/Badge`) dengan `line-height` nyaman dan kontras teks minimal **WCAG AA (4.5:1)**.
2. **Ritme Spasial Konsisten:**
   - Patuhi sistem kelipatan **4px / 8px** untuk margin, padding, dan celah (*gap*).
3. **Cakupan State Lengkap:**
   - Wajib menangani dan mendesain 4 kondisi secara eksplisit:
     1. *Populated State* (kurikulum & progres terisi)
     2. *Loading State* (saat mengambil `manifest.json` / `curriculum.json`)
     3. *Empty State* (belum ada kurikulum terdaftar + panduan langkah berikutnya)
     4. *Error State* (gagal membaca JSON / server mati + tombol *Retry* & pesan jelas)
4. **Ketahanan Responsif & Interaksi:**
   - Layout harus rapi dari layar desktop lebar hingga mobile (`360px`) **tanpa horizontal scroll tak diinginkan**.
   - Semua elemen klikabel punya state `:hover`, `:focus-visible`, dan `:active` yang jelas, serta area sentuh cukup lega.
   - Uji ketahanan terhadap judul modul/kriteria yang panjang agar terbungkus (*wrap*) rapi tanpa merusak grid.

---

## 3. Rubrik Self-Audit 4 Dimensi (Untuk Loop Iterasi Otomatis)

Saat melakukan audit mandiri di dalam *feedback loop*, nilai UI berdasarkan 4 dimensi berikut (berhenti dan perbaiki setiap temuan **Kritis** atau **Mayor** sebelum menyerahkan ke user):

1. **Reference Fidelity & Anti-Slop:** Apakah *Visual Thesis*, palet, tipografi, dan nuansa tata letak selaras dengan referensi user, serta bebas dari elemen slop?
2. **Spacing, Hierarchy & Contrast:** Apakah ritme 4px/8px konsisten, fokus utama (*What's Next*) langsung terbaca, dan kontras teks aman?
3. **Responsive & State Resilience:** Apakah desktop & mobile bebas *overflow*, teks panjang rapi, dan keempat state (*Populated/Loading/Empty/Error*) bekerja?
4. **Hub Functional Completeness:** Apakah seluruh fitur wajib `hub-ui-designer` (*Switcher*, *What's Next*, *DAG Status*, *Node Inspector*, *Cognitive Load/40m badge*, *Persistence*) berfungsi tanpa error konsol?
