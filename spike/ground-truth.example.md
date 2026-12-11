# Ground truth — contoh format

Salin berkas ini menjadi `spike/ground-truth.md`, lalu isi satu baris untuk setiap rekaman di `spike/samples/`.
`ground-truth.md` dan folder `samples/` tidak ikut masuk git (lihat `.gitignore`).

Kolom:

- `file`: nama berkas rekaman di `spike/samples/`.
- `level`: A, B, C atau D (A: belum kenal huruf · B: huruf berharakat dan sambung · C: kata dan ayat pendek, belum lancar · D: tahsin).
- `teks`: teks Arab yang **seharusnya** dibaca, lengkap dengan harakat.
- `benar`: `ya` bila bacaan sengaja dibuat benar, `tidak` bila ada kesalahan yang disengaja.
- `jenis`: hanya untuk `benar = tidak`. Salah satu dari `makhraj`, `harakat`, `mad`, `other`.
- `kata`: hanya untuk `benar = tidak`. Kata di `teks` tempat kesalahan dibuat, disalin persis dari kolom `teks`.
- `catatan`: bebas, misalnya "ض dibaca د".

Satu rekaman cukup memuat **satu** kesalahan yang disengaja, supaya hasilnya bisa dinilai dengan jelas.

| file | level | teks | benar | jenis | kata | catatan |
|------|-------|------|-------|-------|------|---------|
| 01-benar.m4a | C | غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ | ya | | | |
| 02-makhraj.m4a | C | غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ | tidak | makhraj | الضَّالِّينَ | ض dibaca د |
| 03-mad.m4a | D | مَالِكِ يَوْمِ الدِّينِ | tidak | mad | مَالِكِ | mad pada مَا dipendekkan |
| 04-harakat.m4a | B | بَ بِ بُ | tidak | harakat | بِ | kasrah dibaca fathah |
