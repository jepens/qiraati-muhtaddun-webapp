# Spike Fase 0 — Uji evaluasi bacaan (gate ≥80%)

Tujuan: sebelum membangun alur rekam → umpan balik, ukur dulu seberapa sering model Gemini menemukan kesalahan bacaan yang **sengaja** dibuat, berapa lama, dan berapa biayanya. Hasilnya menentukan gate di `MVP_SPEC.md`: ≥80% kesalahan tingkat huruf terdeteksi → lanjut; di bawah itu → koreksi dibatasi ke tingkat kata dan dibicarakan dulu.

Folder ini berdiri sendiri: tidak diimpor oleh aplikasi, tidak ikut build, dan tidak butuh paket npm (cukup Node 22.12+).

## 1. Siapkan rekaman (tugas founder, T1)

1. Buat folder `spike/samples/` dan isi dengan **20 rekaman suara Anda sendiri**, masing-masing ≤30 detik: 10 bacaan benar, 10 dengan satu kesalahan yang disengaja (misalnya ض dibaca د/ظ, mad dipendekkan, harakat keliru). Sebar di level A–D.
   Format yang didukung: `.m4a` (perekam suara HP), `.webm`, `.mp3`, `.wav`, `.ogg`, `.opus`, `.aac`, `.flac`.
2. Salin `spike/ground-truth.example.md` menjadi `spike/ground-truth.md` dan isi satu baris per rekaman. Penjelasan setiap kolom ada di berkas contoh itu.

`samples/`, `ground-truth.md` dan `results/` tidak ikut masuk git, karena repositori ini publik dan rekaman itu suara pribadi.

## 2. Kunci API

Buat kunci di Google AI Studio, lalu isi variabel lingkungan `GEMINI_API_KEY` di terminal Anda sendiri. Jangan tulis kunci ke berkas di repositori.

- PowerShell: `$env:GEMINI_API_KEY = "..."`
- Git Bash: `export GEMINI_API_KEY=...`

Di **free tier**, Google memakai data yang dikirim untuk melatih modelnya. Sesuai keputusan di spec, free tier hanya boleh untuk rekaman suara founder sendiri; pindah ke paid tier sebelum ada rekaman jamaah.

## 3. Jalankan

```bash
node spike/evaluate.mjs --dry-run     # cek berkas dan ground truth, tidak memanggil API
node spike/evaluate.mjs --limit 2     # coba dua rekaman dulu
node spike/evaluate.mjs               # semua rekaman
```

Pilihan lain:

- `--model <kode>`: bawaan `gemini-3.5-flash-lite`. Untuk membandingkan, misalnya `--model gemini-3.8-flash`.
- `--price-in` dan `--price-out`: harga paid tier per 1 juta token (USD) untuk model yang harganya belum dikenal skrip. Harga `gemini-3.5-flash-lite` ($0,30 input termasuk audio, $2,50 output termasuk thinking) sudah tercantum, dicek 11 Desember 2026.
- `--delay-ms`: jeda antarpanggilan, bawaan 4000 ms supaya tidak terkena batas free tier.

Spec menyebut `gemini-2.5-flash-lite`, tetapi Google kini hanya melayani model 2.5 untuk akun yang sudah memakainya, dan menyarankan 3.5 Flash-Lite untuk proyek baru. Karena itu bawaan skrip adalah `gemini-3.5-flash-lite`.

## 4. Baca hasilnya

Ringkasan tercetak di terminal dan tersimpan di `spike/results/<waktu>-<model>.md`, data lengkap di `.json` dengan nama yang sama. Yang dihitung:

- **Deteksi tingkat huruf**: model menunjuk kata yang tepat **dan** jenis kesalahan yang tepat. Ini angka gate.
- **Deteksi tingkat kata**: kata tepat, jenis apa pun.
- **Salah tuduh**: bacaan yang benar tetapi tetap dikoreksi.
- Latensi p50/p90 (target spec: umpan balik p90 < 20 detik), token, dan biaya per evaluasi.

Kecocokan kata dinilai tanpa harakat, jadi untuk latihan huruf tunggal (level A/B) periksa kolom "koreksi model" secara manual.

## 5. Putuskan gate (T3)

Tulis `spike/SPIKE_RESULT.md`: angka deteksi per jenis kesalahan, verdict terhadap gate ≥80%, model dan isi `prompt.md` yang dipakai, serta biaya per evaluasi. Prompt bisa diubah langsung di `spike/prompt.md` lalu skrip dijalankan ulang; `{{LEVEL}}` dan `{{EXPECTED_TEXT}}` diisi otomatis per rekaman.
