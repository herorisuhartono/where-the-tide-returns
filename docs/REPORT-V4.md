# Where the Tide Returns · V4 · 15 Desember 2026

## Paket yang dapat dimainkan

Versi browser desktop Three.js dan TypeScript, satu HTML mandiri berukuran 2.027.787 byte. V beralih antara FPP dan TPP. Settings menyimpan pilihan kamera secara lokal. Di TPP, tahan tombol tengah mouse dan geser ke samping untuk melihat karakter. Kamera kembali ke belakang setelah tombol dilepas. Posisi kamera mendekati penyintas saat terhalang dan beralih sementara ke pandangan mata jika jarak terlalu sempit.

Pemain dan Nia kini memiliki wajah berbasis MakeHuman, rambut acak, pakaian kusam, perban, sepatu bot dan ransel kanvas dengan tali, botol dan gulungan alas tidur. Ada perubahan warna laut dan kabut, pasir basah, tekstur noda dan bayangan lokal. Model dan animasi masih bergaya semi-realistis. Resolusi otomatis menurunkan beban grafis dan mematikan bayangan dinamis di skala rendah.

## Hasil pemeriksaan browser

- TypeScript dan Vite berhasil dikompilasi. Seluruh 22 pengujian simulasi lulus.
- Rute Chromium dengan waktu simulasi dipercepat berhasil dari awal hingga petunjuk di Relay Cay dan kembali, termasuk Nia, memasak, pondok, babi hutan, badai, malam, menyimpan dan memuat ulang, berlayar serta mendarat.
- Pemeriksaan kamera menguji pergantian V, orbit tanpa mengubah arah karakter, halangan buatan di belakang pemain dan tampilan setelah halangan hilang. Pemeriksaan produksi menguji Settings, tombol V, pemuatan ulang, navigasi, inventaris, lampu dan save dari V3 di alamat yang sama.
- 14 tampilan diuji pada lima resolusi desktop dari 960×540 sampai 1920×1080. Ikon atlas diperiksa pada 32 dan 100 piksel.
- Build produksi diuji lewat HTTP lokal. Chromium memblokir file:// pada mesin uji. Pengujian grafis menggunakan Chromium dengan SwiftShader. Kecepatan FPS laptop fisik belum diukur. Tangkapan permainan berasal dari versi browser.

## Proyek Unity

Proyek sumber hibrida Unity 6 URP disertakan terpisah. Mode Web memakai Unity untuk render, serta simulasi, HUD dan audio dari modul browser. Play Mode di Editor hanya menampilkan dua pose kamera awal. Ekspor data dan pergantian kamera pada modul Web diuji dengan WebGL dinonaktifkan. Pemeriksaan sintaks C# lulus. Belum ada kompilasi C#, shader, pemutaran Editor atau pengujian build Web Unity. Kapasitas kosong sekitar 4,6 GiB, sedangkan ukuran terpasang Editor dan Web Build Support sekitar 12,8 GB.

Target selanjutnya adalah menguji proyek di Unity, memeriksa kesesuaian visual dan mengukur frame time di laptop sasaran. Tidak ada deployment.
