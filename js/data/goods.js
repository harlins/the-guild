import { TIERS } from './careers.js';

// Barang. Yang punya `meal` hanya dijual di warung, `export` hanya lewat kapal, `inner` hanya dipakai sendiri; sisanya diperdagangkan di pasar.
export const GOODS = {
  padi: { name: 'Padi', base: 3 }, kelapa: { name: 'Kelapa', base: 4 }, jahe: { name: 'Jahe', base: 6 },
  kayu: { name: 'Kayu', base: 3 }, ikan: { name: 'Ikan asin', base: 5 },
  beras: { name: 'Beras', base: 7 }, gula: { name: 'Gula aren', base: 7 }, minyak: { name: 'Minyak kelapa', base: 12 }, benih: { name: 'Benih unggul', base: 26 },
  bumbu: { name: 'Bumbu', base: 9 },
  bijih: { name: 'Bijih besi', base: 5 }, pamor: { name: 'Batu pamor', base: 22 }, arang: { name: 'Arang', base: 5 }, besi: { name: 'Besi', base: 20 },
  pisau: { name: 'Pisau', base: 27 }, tombak: { name: 'Tombak', base: 45 }, cangkul: { name: 'Cangkul', base: 82 }, keris: { name: 'Keris', base: 235 },
  kunyit: { name: 'Kunyit', base: 5 }, kencur: { name: 'Kencur', base: 6 }, madu: { name: 'Madu', base: 12 }, akar: { name: 'Akar wangi', base: 8 },
  bubuk: { name: 'Bubuk kunyit', base: 17 }, berasKencur: { name: 'Beras kencur', base: 13 }, pegal: { name: 'Jamu pegal', base: 46 }, bugar: { name: 'Jamu bugar', base: 135 },
  garam: { name: 'Garam', base: 4 }, lada: { name: 'Lada', base: 24 }, pala: { name: 'Pala', base: 36 }, rempah: { name: 'Rempah pilihan', base: 54 },
  bukti: { name: 'Bukti', base: 40, inner: true },
  petiRempah: { name: 'Peti rempah', base: 320, export: true }, petiObat: { name: 'Peti jamu', base: 205, export: true },
  wedang: { name: 'Wedang jahe', base: 8, meal: 'minum', spoil: 0.6 }, kue: { name: 'Kue beras', base: 9, meal: 'makan', spoil: 0.2 },
  nasi: { name: 'Nasi bakul', base: 14, meal: 'makan', spoil: 0.35 }, tumpeng: { name: 'Tumpeng kecil', base: 52, meal: 'jamuan', spoil: 0.3 },
};
export const MARKET_GOODS = Object.keys(GOODS).filter((g) => !GOODS[g].meal && !GOODS[g].export && !GOODS[g].inner);
for (const g of MARKET_GOODS) GOODS[g].market = Math.min(160, Math.max(14, Math.round(900 / GOODS[g].base)));

// `cost`: uang yang dibayar saat mulai; `coin`: uang yang diterima saat selesai; `extra`: mati sampai pemain menyalakannya;
// `raid`: melemahkan gerombolan.
const R = (field, tier, name, inputs, out, { cost = 0, coin = 0, extra = false, raid = false } = {}) => ({ field, tier, name, in: inputs, out, cost, coin, extra, raid });
export const RECIPES = {
  padi: R('tani', 1, 'Panen padi', {}, { padi: 4 }),
  kelapa: R('tani', 1, 'Petik kelapa', {}, { kelapa: 3 }),
  jahe: R('tani', 1, 'Gali jahe', {}, { jahe: 2 }),
  beras: R('tani', 2, 'Tumbuk beras', { padi: 4 }, { beras: 3 }),
  gula: R('tani', 3, 'Masak gula aren', { kelapa: 1, kayu: 1 }, { gula: 4 }),
  minyak: R('tani', 4, 'Peras minyak kelapa', { kelapa: 3, kayu: 1 }, { minyak: 4 }),
  benih: R('tani', 5, 'Pilih benih unggul', { padi: 6 }, { benih: 3 }),

  kayu: R('kuliner', 1, 'Cari kayu bakar', {}, { kayu: 4 }),
  bumbu: R('kuliner', 2, 'Ulek bumbu', { jahe: 1, kunyit: 1 }, { bumbu: 3 }),
  wedang: R('kuliner', 3, 'Seduh wedang jahe', { jahe: 1, gula: 1 }, { wedang: 4 }),
  kue: R('kuliner', 3, 'Kukus kue beras', { beras: 2, gula: 1 }, { kue: 4 }),
  nasi: R('kuliner', 4, 'Masak nasi bakul', { beras: 2, ikan: 1, bumbu: 1, kayu: 1 }, { nasi: 4 }),
  tumpeng: R('kuliner', 5, 'Hias tumpeng', { beras: 3, ikan: 2, bumbu: 2, minyak: 1 }, { tumpeng: 2 }),

  kunyit: R('jamu', 1, 'Gali kunyit', {}, { kunyit: 3 }),
  kencur: R('jamu', 1, 'Gali kencur', {}, { kencur: 2 }),
  madu: R('jamu', 1, 'Ambil madu hutan', {}, { madu: 1 }),
  akar: R('jamu', 1, 'Cabut akar wangi', {}, { akar: 2 }),
  bubuk: R('jamu', 2, 'Keringkan kunyit', { kunyit: 3, kayu: 1 }, { bubuk: 2 }),
  berasKencur: R('jamu', 3, 'Racik beras kencur', { kencur: 2, beras: 1, gula: 1 }, { berasKencur: 4 }),
  pegal: R('jamu', 4, 'Racik jamu pegal', { bubuk: 2, jahe: 1, madu: 1 }, { pegal: 2 }),
  bugar: R('jamu', 5, 'Racik jamu bugar', { bubuk: 2, akar: 2, madu: 1, minyak: 1 }, { bugar: 1 }),

  bijih: R('besi', 1, 'Tambang bijih besi', {}, { bijih: 3 }),
  pamor: R('besi', 1, 'Cari batu pamor', {}, { pamor: 1 }),
  arang: R('besi', 2, 'Bakar arang', { kayu: 2 }, { arang: 3 }),
  besi: R('besi', 2, 'Lebur besi', { bijih: 3, arang: 1 }, { besi: 2 }),
  pisau: R('besi', 3, 'Tempa pisau', { besi: 1, kayu: 1 }, { pisau: 2 }),
  tombak: R('besi', 3, 'Tempa tombak', { besi: 1, kayu: 2 }, { tombak: 1 }),
  cangkul: R('besi', 4, 'Tempa cangkul', { besi: 2, kayu: 1 }, { cangkul: 1 }),
  keris: R('besi', 5, 'Tempa keris', { besi: 3, pamor: 1, kayu: 2, arang: 1 }, { keris: 1 }),

  garam: R('dagang', 1, 'Borong garam dari kapal', {}, { garam: 6 }, { cost: 17 }),
  lada: R('dagang', 1, 'Borong lada dari kapal', {}, { lada: 2 }, { cost: 36 }),
  pala: R('dagang', 1, 'Borong pala dari kapal', {}, { pala: 1 }, { cost: 26 }),
  jajaDapur: R('dagang', 2, 'Jaja garam dan gula', { garam: 3, gula: 1 }, {}, { coin: 29 }),
  jajaLada: R('dagang', 2, 'Jaja lada keliling', { lada: 1 }, {}, { coin: 36 }),
  rempah: R('dagang', 3, 'Pilah dan timbang rempah', { lada: 2, pala: 1 }, { rempah: 2 }),
  kontrakBekal: R('dagang', 4, 'Kontrak bekal kapal', { beras: 4, garam: 3, ikan: 2 }, {}, { coin: 84 }),
  kontrakAlat: R('dagang', 4, 'Kontrak perlengkapan kapal', { pisau: 2, minyak: 1 }, {}, { coin: 108, extra: true }),
  petiRempah: R('dagang', 5, 'Siapkan peti rempah', { rempah: 4, kayu: 2 }, { petiRempah: 1 }),
  petiObat: R('dagang', 5, 'Siapkan peti jamu', { pegal: 2, madu: 2, kayu: 1 }, { petiObat: 1 }, { extra: true }),

  ronda: R('jaga', 1, 'Ronda pasar dan kampung', {}, {}, { coin: 10 }),
  jagaGudang: R('jaga', 2, 'Jaga gudang klien', { minyak: 1 }, {}, { coin: 30 }),
  kawal: R('jaga', 3, 'Kawal kiriman klien', { pisau: 1 }, {}, { coin: 56 }),
  lacak: R('jaga', 4, 'Cari bukti dan jejak', {}, { bukti: 1 }),
  sergap: R('jaga', 5, 'Sergap gerombolan', { bukti: 2, tombak: 1 }, {}, { coin: 225, raid: true }),
};
const valueOf = (list) => Object.entries(list).reduce((sum, [g, n]) => sum + GOODS[g].base * n, 0);
// Lama kerja diturunkan dari nilai tambah, supaya semua resep pada satu jenjang sama menguntungkannya.
for (const r of Object.values(RECIPES)) r.labour = Math.round((valueOf(r.out) + r.coin - valueOf(r.in) - r.cost) / TIERS[r.tier - 1].worth);

export const PRICE_LEVELS = { murah: 0.85, wajar: 1.1, mahal: 1.35 };

// Kabar kota: satu per ronde. `supply`/`demand` mengalikan arus barang di pasar.
export const NEWS = [
  { text: 'Pasar berjalan seperti biasa.' },
  { text: 'Perahu nelayan pulang penuh. Ikan asin melimpah di pasar.', good: 'ikan', supply: 1.7 },
  { text: 'Kapal niaga mengisi bekal. Beras dicari di mana-mana.', good: 'beras', demand: 1.7 },
  { text: 'Hujan turun terus. Pasokan gula aren tersendat.', good: 'gula', supply: 0.55 },
  { text: 'Banyak warga pegal setelah kerja bakti. Jamu pegal laris.', good: 'pegal', demand: 1.8 },
  { text: 'Panen raya di pedalaman. Padi murah musim ini.', good: 'padi', supply: 1.7 },
  { text: 'Lahan baru dibuka di selatan. Cangkul dicari petani.', good: 'cangkul', demand: 1.8 },
  { text: 'Ada hajatan di balai kota. Warga lebih gemar jajan.', appetite: 0.6 },
  { text: 'Kapal rempah merapat. Lada melimpah di pasar.', good: 'lada', supply: 1.8 },
  { text: 'Saudagar seberang memborong pala.', good: 'pala', demand: 1.8 },
  { text: 'Tambak garam gagal panen. Garam sulit dicari.', good: 'garam', supply: 0.5 },
  { text: 'Kiriman besi dari seberang tiba. Harga besi jatuh.', good: 'besi', supply: 1.7 },
];

// Tingkat kesulitan. `pay`: upah pemain sebagai pekerja; `wage`: upah yang dibayar pemain;
// `rival`: daya tarik warung pesaing; `debt`: batas bangkrut; `quit`: kas saat pekerja mulai pergi.
export const DIFFICULTY = {
  mudah: { name: 'Mudah', crime: 0.6, money: 60, pay: 1.25, wage: 0.8, tax: 0.05, rival: -0.5, debt: -600, quit: -300, about: 'Gaji Anda lebih besar, upah pekerja dan pajak rendah, utang lebih longgar.' },
  sedang: { name: 'Sedang', crime: 1, money: 20, pay: 1, wage: 1, tax: 0.1, rival: 0, debt: -300, quit: -100, about: 'Seimbang. Kerja tekun akan terbayar.' },
  sulit: { name: 'Sulit', crime: 1.4, money: 10, pay: 0.85, wage: 1.2, tax: 0.18, rival: 0.5, debt: -200, quit: -50, about: 'Gaji Anda kecil, upah pekerja dan pajak tinggi, utang cepat berujung bangkrut.' },
};
