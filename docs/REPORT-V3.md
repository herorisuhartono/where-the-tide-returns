# Where the Tide Returns • First Landfall

Versi uji desktop untuk browser. Dibuat sebagai proyek Three.js dan TypeScript terpisah memakai dua peta elevasi dari koleksi pulau yang disediakan. Workspace sudah berisi proyek dan aset, tanpa editor Unity. Build ini memakai WebGL 2. Tidak ada deploy atau build berbayar.

## Pembaruan warna dan ikon V3

Palet baru memakai panel biru laut, judul hijau mint dan tombol koral. Langit, laut, pantai, pepohonan, cuaca, logo dan peta juga mendapat warna baru. Satu lembar WebP transparan berisi 25 ikon yang dibuat khusus untuk game. Potret Nia dan kompas tetap menggunakan vektor. Menu, pengaturan, tas, resep, dialog dan catatan ekspedisi memakai gaya yang sama. Tidak ada perubahan pada simulasi atau format simpanan.

## Hasil pengujian

| Pengujian | Hasil |
|---|---|
| TypeScript dan build Vite | Lulus. Satu HTML berukuran 1.852.189 byte, termasuk suara, font dan data medan. |
| Ikon | 25 ikon diuji pada ukuran 32 dan 100 piksel. Chromium memuat 10 ikon inventaris dan 6 ikon resep dari satu aset WebP yang tertanam dalam HTML rilis. |
| Tata letak | 14 tampilan diuji pada 960×540, 1024×768, 1280×720, 1366×768 dan 1920×1080. Tidak ditemukan luapan panel atau tumpang tindih pada kelompok HUD utama yang diperiksa. |
| Kompatibilitas save | Di Chromium, simpanan dibuat di V2 lalu diteruskan di V3 pada alamat yang sama. Posisi, isi tas dan kondisi lampu tersimpan. |
| Tes simulasi | 22 dari 22 lulus. Termasuk Nia saat terhalang, mundur dan mengalihkan babi hutan, memasak, peti badai, serta penyimpanan inventaris, pondok, petunjuk dan tugas Nia. |
| Pasang surut | Saat air tinggi jalur pasir ke bangkai kapal tertutup. Pemain bisa kembali setelah surut. Perjalanan ke Relay Cay bisa dilakukan tanpa peti badai dan tanpa melewati jalur pasir. |
| Perahu | Lulus pada awal pasang dan surut. Termasuk simpan dan muat di laut, larangan turun di tengah laut, mendarat, berganti fase pasang, naik lagi, serta kembali ke pantai. |
| Perjalanan dari awal di Chromium | Lulus dengan kontrol waktu di versi pengembangan. Bertemu Nia, menugaskannya mencari bahan, berkemah, memasak, menyimpan dan memuat ulang, mengalihkan babi hutan, mengisi air, menghadapi badai, membuka peti, menyalakan lampu saat malam, berlayar, membaca dan menyematkan petunjuk, memuat ulang dan kembali ke kemah. Tanpa pingsan. |
| HTML hasil rilis | Lulus di Chromium 156 lewat HTTP lokal dengan waktu normal. Membuka kredit, mengatur resolusi, memulai, bergerak, menyalakan lampu, membuka tas dan peta, menyimpan, menjeda, memuat ulang dan memilih Continue. Posisi, isi tas dan lampu dipertahankan. Tidak ada galat browser atau permintaan jaringan keluar selama uji ini. |
| OpenGame CLI | Pemeriksaan paket lokal lulus. Domain yang terdeteksi adalah teks atribusi di lisensi. Pemeriksaan server dan peninjauan platform belum dilakukan. |

## Batas hasil ini

- Rute otomatis memakan 680,9 detik waktu simulasi, termasuk menunggu malam dan pagi. Durasi eksplorasi 15–20 menit masih target untuk pengujian pemain baru.
- Pada tampilan awal pantai 1280 × 720, jumlah segitiga yang dirender turun dari 472.224 menjadi 148.471 setelah objek di luar pandangan disaring. Ini ukuran beban geometri. Lingkungan uji memakai perender perangkat lunak. FPS pada laptop biasa belum diukur.
- Seluruh rute diuji di versi pengembangan dengan waktu simulasi terkendali. Pengujian HTML rilis mencakup fungsi dasar. Pembukaan langsung melalui file lokal, browser lain, dan perangkat seluler belum diverifikasi.
- Model karakter, hewan, gerakan, lingkungan, suara radio sintetis dan efek cuaca masih versi awal. Badai mengikuti jadwal yang ditentukan. Nia memakai penghindaran rintangan lokal dan bisa kembali ke lokasi aman jika terjebak. Penyimpanan memakai satu slot lokal di browser.
- Sebelum publikasi, konfirmasi lisensi aset pulau untuk distribusi, uji waktu bermain dengan pemain baru dan ukur FPS pada laptop dengan grafis terintegrasi.

## Tahap berikutnya

Perluas cerita ke pulau tambahan, lengkapi arsip ekspedisi, perbaiki radio, tingkatkan perahu lalu buka penyeberangan karang. Saat fase penyelamatan tersedia, uji kedua epilog, menunggu jendela surut berikutnya, dan memuat ulang checkpoint sebelum peluncuran. Kedua penyintas harus mencapai kapal penyelamat dalam setiap akhir.
