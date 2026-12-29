// Barang. `market`: stok wajar di Pasar Tirtawangi; tanpa `market` berarti hanya dijual di warung.
export const GOODS = {
  padi: { name: 'Padi', base: 3, market: 120, spoil: 0 },
  beras: { name: 'Beras', base: 7, market: 100, spoil: 0 },
  jahe: { name: 'Jahe', base: 6, market: 50, spoil: 0 },
  gula: { name: 'Gula aren', base: 6, market: 70, spoil: 0 },
  ikan: { name: 'Ikan asin', base: 5, market: 80, spoil: 0 },
  nasi: { name: 'Nasi bakul', base: 12, meal: 'makan', spoil: 0.35 },
  kue: { name: 'Kue beras', base: 9, meal: 'makan', spoil: 0.2 },
  wajik: { name: 'Wajik', base: 15, meal: 'makan', spoil: 0.1 },
  wedang: { name: 'Wedang jahe', base: 7, meal: 'minum', spoil: 0.6 },
};
export const MARKET_GOODS = Object.keys(GOODS).filter((g) => GOODS[g].market);

// `labour`: menit kerja satu pekerja biasa untuk satu kali produksi.
export const RECIPES = {
  padi: { name: 'Panen padi', at: 'sawah', level: 1, labour: 60, in: {}, out: { padi: 4 } },
  beras: { name: 'Tumbuk beras', at: 'sawah', level: 1, labour: 30, in: { padi: 4 }, out: { beras: 3 } },
  jahe: { name: 'Panen jahe', at: 'sawah', level: 1, labour: 60, in: {}, out: { jahe: 3 } },
  gula: { name: 'Sadap dan masak gula', at: 'sawah', level: 2, labour: 45, in: {}, out: { gula: 3 } },
  nasi: { name: 'Masak nasi bakul', at: 'warung', level: 1, labour: 20, in: { beras: 2, ikan: 1 }, out: { nasi: 4 } },
  kue: { name: 'Kukus kue beras', at: 'warung', level: 1, labour: 20, in: { beras: 1, gula: 1 }, out: { kue: 4 } },
  wedang: { name: 'Seduh wedang jahe', at: 'warung', level: 1, labour: 12, in: { jahe: 1, gula: 1 }, out: { wedang: 4 } },
  wajik: { name: 'Masak wajik', at: 'warung', level: 2, labour: 25, in: { beras: 2, gula: 2 }, out: { wajik: 4 } },
};

export const BUILDINGS = {
  sawah: {
    name: 'Sawah',
    levels: [
      { name: 'Sawah', cost: 400, slots: 2, cap: 90, carry: 18, speed: 1 },
      { name: 'Lumbung', cost: 550, slots: 4, cap: 180, carry: 28, speed: 1.15 },
    ],
  },
  warung: {
    name: 'Warung',
    levels: [
      { name: 'Warung', cost: 450, slots: 2, cap: 90, carry: 18, speed: 1 },
      { name: 'Kedai', cost: 650, slots: 4, cap: 180, carry: 28, speed: 1.15 },
    ],
  },
};

export const PRICE_LEVELS = { murah: 0.85, wajar: 1.1, mahal: 1.35 };

// Kabar kota: satu per ronde. `supply`/`demand` mengalikan arus barang di pasar.
export const NEWS = [
  { text: 'Pasar berjalan seperti biasa.' },
  { text: 'Perahu nelayan pulang penuh. Ikan asin melimpah di pasar.', good: 'ikan', supply: 1.7 },
  { text: 'Kapal niaga mengisi bekal. Beras dicari di mana-mana.', good: 'beras', demand: 1.7 },
  { text: 'Hujan turun terus. Pasokan gula aren tersendat.', good: 'gula', supply: 0.55 },
  { text: 'Peracik jamu memborong jahe.', good: 'jahe', demand: 1.8 },
  { text: 'Panen raya di pedalaman. Padi murah minggu ini.', good: 'padi', supply: 1.7 },
  { text: 'Ada hajatan di balai kota. Warga lebih gemar jajan.', appetite: 0.6 },
];

// Tingkat kesulitan. `rival`: daya tarik tambahan warung pesaing; `debt`: batas bangkrut; `quit`: kas saat pekerja mulai pergi.
export const DIFFICULTY = {
  mudah: { name: 'Mudah', money: 1000, wage: 0.8, tax: 0.05, rival: -0.5, debt: -600, quit: -300, about: 'Upah dan pajak rendah, pesaing lemah, dan utang lebih longgar.' },
  sedang: { name: 'Sedang', money: 750, wage: 1, tax: 0.1, rival: 0, debt: -300, quit: -100, about: 'Seimbang. Usaha yang diurus baik akan untung.' },
  sulit: { name: 'Sulit', money: 600, wage: 1.25, tax: 0.18, rival: 0.5, debt: -200, quit: -50, about: 'Upah dan pajak tinggi, pesaing kuat, dan utang cepat berujung bangkrut.' },
};
