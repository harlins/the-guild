# Rencana game: Wangsa Bandar (judul kerja)

Simulasi kehidupan 3D orisinal di browser. Pemain membangun wangsa saudagar di **Bandar Tirtawangi**,
kota pelabuhan fiktif di pesisir utara Jawa sekitar 1450. Lihat [riset](01-riset.md).

## 1. Prinsip

1. **Karya orisinal.** Mengambil ide genre saja. Nama, kota, tokoh, resep, angka, teks, UI, model,
   dan musik dibuat sendiri. Nama serta logo game acuan tidak dipakai di dalam game.
2. **Terinspirasi sejarah, bukan rekonstruksi.** Kota, wangsa, dan urutan gelar difiksikan.
3. **Hormat budaya.** Keragaman agama dan etnis hadir tanpa bonus/penalti bawaan. Perbudakan tidak
   dijadikan mekanik. Kekerasan tidak grafis.
4. **Otomasi dulu.** Pemain mengambil keputusan, bukan mengulang klik.
5. **Statis penuh.** HTML, CSS, dan JavaScript; tanpa server, akun, atau pelacakan.

## 2. Putaran permainan

Miskin -> melamar kerja -> naik jenjang -> beli usaha -> rekrut pekerja -> angkat pengelola ->
kuasai bidang lain -> politik -> ahli waris. Rinciannya di [Jenjang karier](03-jenjang-karier.md).

- 1 ronde = 1 hari game = 6 bulan usia; sekitar 10 menit pada kecepatan 1x.
- Kecepatan: jeda, 1x, 2x, 4x. Perintah bisa diberikan saat jeda.
- Pagi: rencana. Siang: produksi dan pasar. Sore: sosial dan sidang. Malam: intrik.
- Akhir ronde: upah, pajak, penuaan, dan laporan.
- Kalah jika tidak ada ahli waris dewasa. Mode: Wangsa Bebas, lalu Target dan Batas Waktu.

## 3. Karakter

Enam atribut: **Raga, Cekatan, Nalar, Tutur, Niaga, Siasat**. Pemain mengendalikan sampai 3 anggota.

| Jalur | Usaha tingkat 1 -> 2 -> 3 |
|---|---|
| Juragan Pangan | Sawah -> Lumbung -> Perkebunan; Warung -> Kedai -> Balai Jamuan |
| Pengrajin | Bengkel Pandai Besi -> Bengkel Keris -> Empu; Tenun -> Batik -> Busana Agung |
| Cendekia | Peracik Jamu -> Balai Pengobatan; Penulis Lontar -> Balai Pustaka |
| Penyamun | Pondok Gelap -> Jaringan Selundup -> Sarang Mata-mata |

Pernikahan membuka satu usaha tingkat dasar dari jalur pasangan. Anak belajar pada usia 6, magang
pada 10, dan bisa dimainkan pada 16. Hubungan romantis hanya untuk karakter dewasa.

## 4. Ekonomi

| Bahan | Olahan | Produk akhir / kegunaan |
|---|---|---|
| Padi | Beras | Nasi, kue beras |
| Kelapa, aren | Gula aren, minyak | Jajanan, jamuan |
| Ikan, garam | Ikan asin | Bekal kapal, dagang antarbandar |
| Kapas | Benang, kain | Lurik, batik, busana untuk syarat sosial |
| Bijih besi, arang | Besi | Alat tani, perkakas, keris |
| Kayu jati | Papan | Perabot, bangunan, perahu |
| Kunyit, jahe, kencur | Ramuan | Jamu pemulih |
| Daun lontar | Lembar tulis | Surat, kitab, bukti hukum |
| Lada, pala, cengkih | - | Komoditas kapal bernilai tinggi |

- Harga: `dasar x clamp((permintaan / stok)^elastisitas, 0.5, 2.0)`.
- NPC sungguh mengonsumsi barang; stok tidak muncul begitu saja.
- Pikulan, gerobak sapi, dan perahu punya kapasitas, kecepatan, serta risiko.
- Aturan otomatis: batas stok, harga jual minimum, prioritas resep, dan rute berulang.
- Mata uang: kepeng. Kapal datang mengikuti angin muson barat dan timur.

## 5. Derajat, politik, hukum

**Derajat (fiksi):** Kawula -> Warga -> Juragan -> Saudagar -> Priyagung -> Wangsa Agung. Syaratnya
gabungan biaya, nama baik, dan jasa kota. Tiap derajat membuka slot usaha, rumah, dan jabatan.

| Tingkat | Jabatan | Wewenang |
|---|---|---|
| 1 | Lurah Kampung, Juru Pasar | perbaikan kampung; biaya lapak |
| 2 | Kepala Penjaga, Jaksa | patroli; sidang |
| 3 | Syahbandar | bea pelabuhan dan izin kapal |
| 4 | Adipati Bandar | pajak dan undang-undang kota |

Pemilihan oleh dewan adalah abstraksi gameplay, bukan klaim sejarah. Suara dihitung dari relasi,
nama baik, janji, dan suap; alasan setiap suara ditampilkan setelahnya. Masa jabatan 2 ronde.

**Hukum:** tindakan gelap dapat meninggalkan saksi atau barang bukti. Bukti punya bobot dan masa
berlaku, dan bisa dipakai untuk menuntut, berdamai, atau memeras. Tiga hakim memberi suara.
Hukuman: denda, ganti rugi, sita barang, kurungan, atau pengasingan.

**Saingan:** 3 wangsa AI pada MVP, kemudian 5. Kepribadian: hemat, ambisius, dermawan, licik.

## 6. Tampilan dan suara

- Low-poly bergaya diorama, kamera miring bebas putar/zoom; warna bata, jati, nila, dan laut.
- Bangunan modular: tiang kayu, bata merah, atap limasan/genteng, gapura, dan dermaga.
- Model dibuat prosedural dari kode, sehingga unduhan kecil dan lisensinya jelas.
- Musik orisinal prosedural dengan Web Audio, terinspirasi laras pelog/slendro.
- UI Bahasa Indonesia; teks dipisah supaya bahasa Inggris bisa ditambahkan.

## 7. Arsitektur

```text
index.html
css/
js/
  main.js        # memulai aplikasi
  sim/           # aturan murni: waktu, ekonomi, keluarga, politik, hukum, AI
  world/         # adegan three.js, kamera, bangunan, warga
  ui/            # panel DOM
  data/          # barang, resep, bangunan, jabatan, teks
  save/          # simpan, muat, migrasi versi
vendor/three/    # versi dikunci + lisensi MIT
tests/
```

| Keputusan | Alasan |
|---|---|
| ES modules + import map, tanpa build | Langsung cocok untuk GitHub Pages |
| three.js 0.188.0 disimpan lokal | Tidak bergantung CDN; terbaru saat riset, lisensi MIT |
| `WebGLRenderer` | Dukungan browser luas; WebGPU dapat dievaluasi kemudian |
| `sim/` tanpa DOM/three.js | Bisa diuji di Node dan dijalankan cepat |
| Tick tetap + RNG ber-seed | Hasil dapat diulang untuk uji dan pelacakan bug |
| Graf jalan + A* | Lebih stabil daripada navmesh |
| IndexedDB + ekspor/impor JSON | Simpanan lokal dan cadangan manual |

Semua path relatif karena situs berada di `/wangsa-bandar/`. Target: 60 fps di laptop biasa dan 30 fps
di ponsel menengah dengan 150 warga terlihat, unduhan awal di bawah 5 MB, dan draw call di bawah
200 memakai instancing. Batas situs GitHub Pages 1 GB dan bandwidth lunak 100 GB/bulan.

## 8. Tahapan

| Tahap | Isi | Selesai bila |
|---|---|---|
| 0. Fondasi | Halaman, three.js lokal, kamera, waktu, tes, deploy Pages | Adegan tampil di URL publik tanpa error |
| 1. Irisan bermain | Kota kecil, 1 tokoh, sawah + warung, pasar, pekerja, simpan/muat | Bisa untung/rugi 5 ronde |
| 2A. Karier | Mulai miskin, lowongan, 6 jenjang, keahlian, tempat bahan, bidang Tani, Kuliner, Jamu, dan Pandai Besi, usaha sendiri dengan pekerja per jenjang | Dari 20 kepeng sampai membeli usaha pertama |
| 2B-1. Saudagar | Bidang Saudagar, pelayaran, timbun barang, pesanan borongan, Lewati hari | Usaha dagang untung di semua tingkat |
| 2B-2. Bayangan | Penyamun dan Pengawal bersamaan | Kiriman mahal layak dikawal, yang murah tidak |
| 2B-3. Juragan | Pengelola untuk usaha sendiri, sifat pekerja, 3 wangsa saingan | Dua usaha berjalan tanpa diurus pemain selama 20 ronde |
| 2B-4. Tenun | Bidang Tenun: benang, lurik, batik | Setara dengan bidang lain dalam simulasi |
| 3. Wangsa | Relasi, menikah, anak, pendidikan, waris | Permainan lanjut ke generasi kedua |
| 4. Kuasa | Derajat, jabatan, pemilihan, bukti, sidang, intrik | Bisa menang lewat dagang atau politik |
| 5. Laut dan poles | Kapal, muson, acara, tutorial, audio, ponsel, keseimbangan | Pemain baru paham tanpa bantuan |

**Status:** Tahap 0, 1, 2A, 2B-1, 2B-2, dan 2B-3 selesai. Game terbit di GitHub Pages, termasuk sebagai PWA. Atribut Siasat
dan batas usia dengan ahli waris menyusul bersama tahap yang memakainya.

**MVP = Tahap 0-3.** Multipemain, kampanye, interior bangunan, dan pertempuran taktis di luar cakupan.

## 9. Risiko

| Risiko | Penanganan |
|---|---|
| Cakupan melebar | Setiap tahap harus dapat dimainkan sebelum lanjut |
| Ekonomi runtuh | Uji simulasi panjang dengan banyak seed |
| Lambat dengan banyak warga | Instancing, LOD, warga jauh disimulasikan abstrak |
| Kesalahan budaya/sejarah | Tandai fiksi dan tinjau istilah sebelum rilis |

## 10. Keputusan yang masih terbuka

Judul final, nama kota, dan lisensi kode. Tidak satu pun menghambat Tahap 0.
