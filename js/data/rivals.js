// Tiga wangsa saingan. Setiap wangsa memegang dua usaha warga yang sudah ada di kota.
// `growth`: pemasukan dasar per ronde; `habits`: bobot tindakan bermusuhan.
export const RIVALS = {
  wiguna: { name: 'Wangsa Wiguna', head: 'Ki Wiguna', fields: ['tani', 'kuliner'], style: 'Tekun', money: 2400, growth: 150,
    about: 'Tuan tanah lama. Lebih suka bersaing harga daripada bermain kotor.', habits: { harga: 5, bajak: 1, kabar: 1, gerombolan: 0 } },
  kencana: { name: 'Wangsa Kencana', head: 'Nyi Kencana', fields: ['jamu', 'dagang'], style: 'Cerdik', money: 3200, growth: 190,
    about: 'Peracik dan pedagang dengan telinga di setiap sudut pasar.', habits: { harga: 2, bajak: 4, kabar: 3, gerombolan: 1 } },
  rangga: { name: 'Wangsa Rangga', head: 'Ki Rangga', fields: ['besi', 'jaga'], style: 'Keras', money: 2800, growth: 170,
    about: 'Pandai besi yang tidak segan memakai jasa orang kasar.', habits: { harga: 1, bajak: 2, kabar: 1, gerombolan: 4 } },
};
export const TRUCE_ROUNDS = 8;

// Sifat pekerja. Ditentukan sekali untuk setiap orang.
export const TRAITS = [
  { name: 'biasa saja', out: 1, defect: 1, wage: 1 },
  { name: 'rajin', out: 1.08, defect: 1, wage: 1.05 },
  { name: 'teliti', out: 0.97, defect: 0.4, wage: 1.03 },
  { name: 'ceroboh', out: 1.02, defect: 1.7, wage: 0.85 },
  { name: 'setia', out: 1, defect: 1, wage: 1, loyal: true },
];
export const traitOf = (p) => TRAITS[(p.id * 7) % TRAITS.length];

// Tugas yang bisa diserahkan kepada Pengelola.
export const DUTIES = {
  orang: { name: 'Pekerja', about: 'Mengisi tempat kosong, menaikkan yang mampu, dan mengganti yang lemah.' },
  niaga: { name: 'Pesanan dan rute', about: 'Menerima pesanan yang sanggup dikerjakan dan memilih rute kapal.' },
  kawal: { name: 'Pengawal', about: 'Menyesuaikan jumlah pengawal dengan bahaya.' },
  bangun: { name: 'Bangunan', about: 'Meningkatkan bangunan saat uang berlebih.' },
};
export const RESERVES = [0, 300, 800, 2000];
