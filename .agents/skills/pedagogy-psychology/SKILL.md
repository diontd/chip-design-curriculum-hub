---
name: pedagogy-psychology
description: >-
  Use this skill when designing skill progression, calibrating difficulty transitions between nodes, sizing modules for a 40-minute daily routine around an 8-hour workday, or revising a curriculum where the learner feels overwhelmed or stuck. Applies Cognitive Load Theory, Zone of Proximal Development scaffolding, and spaced/interleaved practice.
---

# Pedagogy & Learning Psychology

Skill ini memastikan kurikulum tidak hanya benar secara teknis, tetapi juga **manusiawi dijalani** oleh pembelajar yang memiliki rutinitas kerja 8 jam sehari dan jendela fokus sekitar **40 menit per hari**.

---

## 1. Cognitive Load Budget (Batas Beban Kerja Otak)

Berdasarkan *Cognitive Load Theory*, memori kerja manusia cepat jenuh bila dipaksa memproses terlalu banyak elemen baru sekaligus (terutama setelah lelah bekerja):

1. **Batas Konsep Baru (`new_concepts_count <= 3`):**
   - Setiap node maksimal memperkenalkan **1–3 konsep/teknik benar-benar baru**.
   - Jika sebuah topik ternyata mengandung >= 4 konsep baru yang saling bergantung, **pecah menjadi 2 node** (atau sisipkan *Bridge Node*).
2. **Kurangi *Extraneous Load*:**
   - Jangan melempar teori abstrak sebelum pembelajar melihat fenomena nyatanya (gunakan pendekatan *concrete-before-abstract* atau simulasi/contoh nyata terlebih dahulu).
   - Pisahkan fase membaca teori (*mental_model*) dari fase melatih kelancaran tangan/alat (*mechanics*).
3. **Tag Beban Kognitif Harian (`cognitive_load`):**
   - `ringan`: latihan motorik/mekanis berulang, *spaced review*, atau pengamatan terpandu (aman dikerjakan saat energi pasca-kerja rendah).
   - `sedang`: penerapan 1–2 konsep baru ke mini-project terstruktur.
   - `berat`: abstraksi tinggi, *debugging* terbuka, atau integrasi multi-sistem (idealnya dijadwalkan saat energi segar/akhir pekan).

---

## 2. Anti-Jump Scaffolding (Mencegah Jurang Kesulitan)

Kegagalan kurikulum paling sering terjadi ketika lompatan dari Node $A$ ke Node $B$ terlalu terjal:

- **Uji Transisi Prasyarat:** Untuk setiap pasang `(prerequisite -> node)`, tanyakan: *"Apakah seseorang yang baru saja lulus Mastery Gate di prasyarat bisa langsung memulai Drill 1 di node ini dalam 10 menit pertama tanpa bingung total?"*
- Jika jawabannya **Tidak**, wajib lakukan salah satu:
  1. **Sisipkan Bridge Node:** Node pendek (`ringan` atau `sedang`, 1–2 sesi) yang khusus menjembatani celah mekanik atau mental model.
  2. **Worked-Example Scaffolding (`scaffolding_note`):** Pada Drill 1, berikan contoh jadi (*worked example*) atau kerangka setengah jadi (*completion problem*) sebelum meminta eksekusi mandiri.

---

## 3. Desain Sesi 40 Menit (Workday-Resilient Chunking)

Kurikulum tidak boleh menuntut blok waktu 2–3 jam tanpa jeda untuk mencapai progres bermakna:

- **Unit Atomik <= Anggaran Harian (`session_minutes` <= `learner_profile.daily_session_minutes`, default 40):** Setiap *drill* harus punya titik mulai dan berhenti yang jelas dalam satu kali duduk (misal: 5 menit pemanasan/review + 25 menit latihan inti + 10 menit catat hasil). Validator menolak drill yang lebih panjang dari sesi.
- **Mini-Project Terpecah:** Jika *mini_project* membutuhkan total ~2 jam (`sessions_count: 3`), nyatakan langkahnya dalam sub-tahap 40 menit agar bisa dicicil di sela waktu kerja tanpa kehilangan konteks.
- **Quick Win di Tier 1:** Node paling awal (`M01`–`M02`) wajib menghasilkan output nyata yang memuaskan dalam 1–2 sesi pertama untuk membangun momentum awal.

---

## 4. Spaced Practice & Interleaving

Karena waktu belajar harian singkat dan terpotong aktivitas kerja 8 jam, ingatan mudah memudar bila hanya dilatih sekali lalu ditinggal:

- Pada node tingkat `T2` ke atas, sisipkan minimal **1 drill singkat (5–15 menit)** yang mencampur ulang (*interleave*) keterampilan dari node prasyarat sebelumnya dan isi field `spaced_review_of` dengan ID node terkait.
- Tujuannya menjaga kelancaran lama tetap hidup sambil mengaitkannya dengan konteks baru.
