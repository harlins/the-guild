// Bidang usaha dan jenjang karier. Jenjang 1-5 mengerjakan produksi, jenjang 6 mengelola.
export const TIERS = [
  { name: 'Buruh', wage: 30, rounds: 1.5, worth: 0.11 },
  { name: 'Magang', wage: 48, rounds: 2, worth: 0.18 },
  { name: 'Juru', wage: 72, rounds: 2, worth: 0.27 },
  { name: 'Tukang', wage: 105, rounds: 2.5, worth: 0.39 },
  { name: 'Ahli', wage: 150, rounds: 3, worth: 0.56 },
  { name: 'Pengelola', wage: 170, rounds: 3 },
];
export const CRAFT_TIERS = 5;

// `capital`: modal kerja yang dianjurkan di luar harga usaha. `site`: tempat Buruh mengumpulkan bahan; null berarti di lahan usaha itu sendiri.
export const FIELDS = {
  tani: { name: 'Tani', cost: 480, capital: 150, site: null, shops: ['Sawah', 'Lumbung'], about: 'Padi, kelapa, dan olahannya.' },
  kuliner: { name: 'Kuliner', cost: 620, capital: 400, site: 'hutan', shops: ['Warung', 'Kedai'], about: 'Memasak dan melayani warga yang lapar.' },
  jamu: { name: 'Jamu', cost: 760, capital: 450, site: 'lereng', shops: ['Rumah Jamu', 'Balai Jamu'], about: 'Meramu tanaman dari lereng gunung.' },
  besi: { name: 'Pandai Besi', cost: 900, capital: 400, site: 'tambang', shops: ['Bengkel', 'Bengkel Keris'], about: 'Dari bijih tambang sampai keris.' },
  dagang: { name: 'Saudagar', cost: 1000, capital: 1000, site: 'dermaga', shops: ['Gudang', 'Gudang Besar'], about: 'Membeli murah, menjual mahal, dan berlayar ke bandar lain.',
    titles: ['Kuli Angkut', 'Penjaja', 'Juru Timbang', 'Juru Tawar', 'Nakhoda'] },
  jaga: { name: 'Pengawal', cost: 820, capital: 450, site: 'pasar', shops: ['Rumah Jaga', 'Benteng Jaga'], about: 'Menjaga orang dan barang, lalu memburu gerombolan.',
    titles: ['Peronda', 'Penjaga Gudang', 'Pengawal Kiriman', 'Pelacak', 'Kepala Regu'] },
};
/** Nama jenjang; sebagian bidang punya sebutan sendiri. */
export const tierName = (field, tier) => FIELDS[field].titles?.[tier - 1] ?? TIERS[tier - 1].name;

// Tujuan pelayaran. `price`: harga jual peti dibanding harga dasar; `wind`: musim dengan angin searah;
// `delay`/`against`: peluang terlambat satu ronde dengan angin searah dan melawan angin; `loss`: peluang muatan rusak.
export const PORTS = {
  muara: { name: 'Muara Kencana', rounds: 1, price: 1, wind: null, delay: 0.05, against: 0.05, loss: 0 },
  karang: { name: 'Karang Wangi', rounds: 2, price: 1.18, wind: 'musim kemarau', delay: 0.1, against: 0.5, loss: 0.05 },
  seroja: { name: 'Pulau Seroja', rounds: 3, price: 1.4, wind: 'musim hujan', delay: 0.1, against: 0.5, loss: 0.15 },
};
// Jenjang Penyamun. Pekerjaannya malam hari; naik karena kepercayaan gerombolan, bukan jam kerja.
// `heat`: kenaikan buron, `fine`: denda bila tertangkap, `at`: tempat di PLACES atau LOTS.
export const SHADOW = [
  { name: 'Pengintai', job: 'Mengamati rute kuli', at: 'pasar', pay: [6, 12], chance: 0.82, heat: 4, fine: 15 },
  { name: 'Pencopet', job: 'Mencopet di pasar', at: 'pasar', pay: [16, 34], chance: 0.72, heat: 9, fine: 25 },
  { name: 'Penyusup', job: 'Menyusup ke gudang orang', at: 'gudangRatna', pay: [45, 85], chance: 0.64, heat: 13, fine: 45 },
  { name: 'Penyelundup', job: 'Menyelundupkan barang lewat dermaga', at: 'dermaga', pay: [85, 150], chance: 0.66, heat: 13, fine: 80 },
  { name: 'Pembegal', job: 'Mencegat kiriman di jalan hutan', at: 'hutan', pay: [140, 250], chance: 0.6, heat: 17, fine: 130 },
  { name: 'Kepala Gerombolan', job: 'Membagi tugas dan hasil', at: 'rawa', pay: [50, 80], chance: 0.9, heat: 8, fine: 200 },
];
export const MAX_GUARDS = 4;

// Jumlah tempat kerja per jenjang 1-5 untuk setiap tingkat bangunan.
export const SLOTS = [[2, 1, 1, 1, 1], [3, 2, 2, 2, 1]];

export const FOCUS = {
  rajin: { name: 'Rajin', out: 1.15, defect: 1.4, learn: 1, about: 'Hasil lebih banyak, cacat lebih sering.' },
  teliti: { name: 'Teliti', out: 0.92, defect: 0.4, learn: 1, about: 'Sedikit lebih lambat, cacat jarang.' },
  belajar: { name: 'Belajar', out: 0.85, defect: 1, learn: 1.35, about: 'Keahlian naik lebih cepat, hasil berkurang.' },
};

// Kejadian saat bekerja. Efek: money, fame, learn (poin keahlian jenjang sekarang); `caught`: peluang ketahuan.
// `field`: hanya muncul di bidang itu.
export const EVENTS = [
  { text: 'Seorang rekan kelelahan dan meminta Anda menggantikan bebannya.', options: [
    { label: 'Bantu dia', fame: 2, learn: -3, result: 'Ia menceritakan kebaikan Anda kepada tetangga.' },
    { label: 'Tetap pada tugas sendiri', learn: 4, result: 'Pekerjaan Anda selesai dengan rapi.' }] },
  { text: 'Pekerja tertua menawarkan satu trik lama, asalkan Anda mentraktirnya makan.', options: [
    { label: 'Traktir (8 kepeng)', money: -8, learn: 12, result: 'Triknya sederhana, tetapi sangat berguna.' },
    { label: 'Tolak dengan sopan', result: 'Ia mengangguk dan kembali bekerja.' }] },
  { text: 'Anda menemukan pundi berisi 15 kepeng di jalan masuk.', options: [
    { label: 'Cari pemiliknya', fame: 3, result: 'Pemiliknya seorang nenek. Kabar kejujuran Anda menyebar.' },
    { label: 'Simpan saja', money: 15, fame: -2, result: 'Seseorang melihat Anda memungutnya.' }] },
  { text: 'Pelanggan mengeluh barangnya kurang bagus dan menuding Anda.', options: [
    { label: 'Dengarkan dan perbaiki', learn: 6, result: 'Anda belajar mengenali kesalahan itu.' },
    { label: 'Ganti rugi (6 kepeng)', money: -6, fame: 2, result: 'Pelanggan pulang dengan puas.' }] },
  { text: 'Hujan deras menghentikan pekerjaan sebentar.', options: [
    { label: 'Bereskan peralatan', learn: 5, result: 'Anda jadi hafal kegunaan setiap alat.' },
    { label: 'Mengobrol dengan yang lain', fame: 1, result: 'Anda pulang dengan beberapa kenalan baru.' }] },
  { field: 'jaga', text: 'Seorang asing menawarkan 45 kepeng asalkan Anda menoleh ke arah lain malam ini.', options: [
    { label: 'Tolak dan laporkan', fame: 4, learn: 5, result: 'Kepala regu mencatat kejujuran Anda.' },
    { label: 'Terima suapnya', money: 45, caught: 0.35, caughtFame: -12, result: 'Tidak ada yang melihat. Untuk kali ini.', caughtResult: 'Ada saksi. Nama Anda jadi bahan bisik-bisik.' }] },
  { field: 'jaga', text: 'Anda melihat kawan lama membawa barang yang tampaknya curian.', options: [
    { label: 'Tahan dia', fame: 3, learn: 6, result: 'Ia marah, tetapi pemilik barang berterima kasih.' },
    { label: 'Biarkan pergi', learn: -4, result: 'Ia menghilang di balik pasar.' }] },
];
