// Bangunan prosedural. Setiap fungsi menggambar pada titik acuan `kit.at(...)`, menghadap +z.
import { C } from './kit.js';

export function house(k, variant) {
  const wall = [C.bambu, C.plester, C.jati, C.bambu][variant % 4];
  const roof = [C.rumbia, C.genteng, C.gentengTua, C.ijuk][(variant * 7 + 1) % 4];
  k.box(6.6, 0.4, 5.6, C.batu);
  k.box(5.4, 2.2, 3.6, wall, 0, 0.4, -0.5);
  k.box(1.1, 1.7, 0.1, C.jatiTua, 0.9, 0.4, 1.32);
  k.box(1, 0.8, 0.1, C.jatiTua, -1.3, 1.1, 1.32);
  for (const x of [-2.8, 2.8]) k.post(0.11, 2.1, C.jatiTua, x, 0.4, 2.4);
  if (variant % 3 === 0) k.gable(7.4, 6.6, 2.2, roof, wall, 2.5);
  else k.hip(7.4, 6.6, 2.3, variant % 3 === 1 ? 3 : 1.6, roof, 2.5);
}

export function playerHouse(k) {
  k.box(8, 0.6, 6.6, C.bata);
  k.box(6.2, 2.4, 4, C.jati, 0, 0.6, -0.7);
  k.box(1.4, 1.9, 0.1, C.kunyit, 0, 0.6, 1.33);
  for (const x of [-3.3, -1.2, 1.2, 3.3]) k.post(0.14, 2.4, C.jatiTua, x, 0.6, 2.8);
  k.hip(9, 7.6, 1.4, 5, C.genteng, 3);
  k.hip(5.6, 4, 1.9, 2.4, C.gentengTua, 3.9);
  k.post(0.07, 2.4, C.jatiTua, 3.9, 0, 3.6);
  k.box(0.9, 1.3, 0.05, C.nila, 3.4, 1.1, 3.6);
}

/** Pendopo joglo tanpa dinding. */
export function hall(k) {
  k.box(13, 0.9, 11, C.bata);
  k.box(14, 0.4, 12, C.bataTua);
  for (const x of [-5.6, -2, 2, 5.6]) for (const z of [-4.6, -1.7, 1.7, 4.6]) k.post(0.2, 3 + (Math.abs(x) < 3 && Math.abs(z) < 3 ? 1.4 : 0), C.jatiTua, x, 0.9, z);
  k.hip(14, 12, 1.7, 8, C.genteng, 3.8);
  k.hip(8, 6.4, 2.8, 3, C.gentengTua, 5);
  k.box(3, 0.5, 2, C.kunyit, 0, 0.9, -2);
}

/** Gapura belah bata merah. */
export function gate(k) {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) k.box(3 - i * 0.42, 1.1, 1.9 - i * 0.18, i % 2 ? C.bataTua : C.bata, s * (3.4 + (3 - i * 0.42) / 2), i * 1.1, 0);
    k.box(9, 1.6, 0.9, C.bata, s * 10.5, 0, 0);
    k.box(9.2, 0.25, 1.2, C.bataTua, s * 10.5, 1.6, 0);
  }
}

export function stall(k, cloth, goods) {
  for (const x of [-1.3, 1.3]) for (const z of [-0.9, 0.9]) k.post(0.07, 2.1, C.bambu, x, 0, z);
  k.gable(3.3, 2.6, 0.8, cloth, cloth, 2.1);
  k.box(2.6, 0.75, 1.1, C.jati, 0, 0, 0.3);
  for (let i = 0; i < 4; i++) k.shape('ball', 0.5, 0.45, 0.5, goods[i % goods.length], -0.95 + i * 0.63, 0.92, 0.3);
}

export function eatery(k, level, rival = false) {
  const w = level > 1 ? 8.4 : 6.4, roof = rival ? C.rumbia : level > 1 ? C.gentengTua : C.genteng;
  k.box(w, 0.35, 6, rival ? C.batu : C.bata);
  k.box(w - 1, 0.9, 0.2, rival ? C.bambu : C.jati, 0, 0.35, -2.4);
  k.box(1.6, 1.1, 1.2, C.bataTua, -w / 2 + 1.5, 0.35, -1.5);
  for (const x of [-w / 2 + 0.4, w / 2 - 0.4]) k.post(0.11, 2.2, C.jatiTua, x, 0.35, -2.4);
  for (const x of [-w / 2 + 0.4, w / 2 - 0.4]) k.post(0.11, 2.2, C.jatiTua, x, 0.35, 2.5);
  k.hip(w + 1.2, 7.2, 1.8, w - 3, roof, 2.5);
  if (level > 1) k.hip(4.4, 3.6, 1.6, 1.6, C.genteng, 3.7);
  k.box(w - 2, 0.9, 0.6, C.jatiTua, 0, 0.35, 0);
  for (let i = 0; i < 3; i++) k.shape('ball', 0.55, 0.5, 0.55, [C.bataTua, C.kunyit, C.daun][i], -1.2 + i * 1.2, 1.45, 0);
  for (const x of level > 1 ? [-2.6, 0, 2.6] : [-1.6, 1.6]) { k.box(1.5, 0.45, 0.6, C.jati, x, 0.35, 1.8); }
  k.box(0.08, 1, 1.5, rival ? C.sogan : C.nila, w / 2 + 0.3, 1.4, 2.2);
}

/** Petak sawah bertingkat dengan pematang; rumpun padi digambar terpisah. */
export function field(k, level) {
  k.box(25, 0.3, 18, C.tanah, 0, -0.1, 0);
  for (const [x, z] of PLOTS) {
    k.box(7.2, 0.12, 7.4, C.air, x, 0.2, z);
    for (const s of [-1, 1]) { k.box(7.98, 0.42, 0.45, C.daunMuda, x, 0, z + s * 3.9); k.box(0.45, 0.4, 7.35, C.daunMuda, x + s * 3.765, 0, z); }
  }
  k.at0(-9.4, 0, 5.4);
  if (level > 1) {
    for (const x of [-1.6, 1.6]) for (const z of [-1.4, 1.4]) k.post(0.16, 1.2, C.jatiTua, x, 0.2, z);
    k.box(4, 2.4, 3.6, C.bambu, 0, 1.4, 0);
    k.gable(5, 5, 2.4, C.ijuk, C.bambu, 3.8);
  } else {
    for (const x of [-1.2, 1.2]) for (const z of [-1, 1]) k.post(0.09, 1.9, C.jatiTua, x, 0.2, z);
    k.box(2.8, 0.15, 2.4, C.bambu, 0, 0.9, 0);
    k.gable(3.6, 3.4, 1.2, C.rumbia, C.rumbia, 2.1);
  }
}
export const PLOTS = [[-8, -4.4], [0, -4.4], [8, -4.4], [0, 4.4], [8, 4.4]];

export function emptyLot(k, field) {
  const [w, d] = field === 'tani' ? [24, 17] : [7, 6];
  k.box(w, 0.12, d, field === 'tani' ? 0x93894f : C.tanah);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    k.post(0.1, 1.1, C.jatiTua, x * w / 2, 0, z * d / 2);
    k.box(0.4, 0.3, 0.06, C.merah, x * w / 2 + 0.2, 0.8, z * d / 2);
  }
}

export function boat(k, big) {
  const l = big ? 11 : 5, w = big ? 3.4 : 1.5;
  k.box(l * 0.7, w * 0.45, w, C.jati, 0, 0, 0);
  for (const s of [-1, 1]) {
    k.shape('box', l * 0.24, w * 0.42, w * 0.7, C.jatiTua, s * l * 0.42, w * 0.38, 0, 0, 0, s * 0.45);
  }
  k.box(l * 0.66, 0.12, w * 0.8, C.bambu, 0, w * 0.45, 0);
  if (big) {
    k.box(3, 1.5, 2.4, C.bambu, -2.4, 1.5, 0);
    k.at0(-2.4, 3, 0);
    k.gable(3.6, 3, 0.8, C.rumbia, C.rumbia);
    k.at0(2.4, 0, 0);
  }
  const h = big ? 9 : 4;
  k.post(0.12, h, C.jatiTua, l * 0.1, 0.6, 0);
  k.shape('box', l * 0.42, h * 0.55, 0.08, big ? C.sogan : C.putih, l * 0.1 + l * 0.12, h * 0.62, 0.15, 0, 0, 0.32);
}

export function palm(k, h, lean) {
  for (let i = 0; i < 4; i++) k.shape('tube', 0.34 - i * 0.04, h / 4 + 0.1, 0.34 - i * 0.04, C.jati, lean * i * i * 0.09, h / 8 + (i * h) / 4, 0, 0, 0, -lean * i * 0.07);
  const x = lean * 0.95;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    k.shape('box', 2.6, 0.08, 0.55, i % 2 ? C.daun : C.daunMuda, x + Math.cos(a) * 1.15, h + 0.05, Math.sin(a) * 1.15, 0, -a, -0.35);
  }
}

export function tree(k, s, tint) {
  k.post(0.25 * s, 2 * s, C.jatiTua, 0, 0, 0);
  k.shape('ball', 3.4 * s, 2.6 * s, 3.4 * s, tint, 0, 3 * s, 0);
  k.shape('ball', 2.3 * s, 2 * s, 2.3 * s, C.daunMuda, 0.8 * s, 4 * s, 0.4 * s);
}

/** Bengkel pandai besi: atap terbuka, tungku bata bercerobong, dan landasan. */
export function forge(k, level) {
  const w = level > 1 ? 8.2 : 6.6;
  k.box(w, 0.3, 6, C.batu);
  for (const x of [-w / 2 + 0.4, w / 2 - 0.4]) for (const z of [-2.5, 2.5]) k.post(0.14, 2.6, C.jatiTua, x, 0.3, z);
  k.gable(w + 1, 7, 2.1, C.ijuk, C.jatiTua, 2.9);
  k.box(2, 1.3, 1.8, C.bataTua, -w / 2 + 1.6, 0.3, -1.4);
  k.box(0.9, 5, 0.9, C.bata, -w / 2 + 1.6, 1.2, -2);
  k.box(1.2, 0.3, 0.9, C.api, -w / 2 + 1.6, 1.5, -1.1);
  k.post(0.35, 0.7, C.jati, 0.9, 0.3, 0.6).box(1.2, 0.35, 0.5, 0x5c6470, 0.9, 1, 0.6);
  k.box(2.4, 0.8, 0.7, C.jati, 1.4, 0.3, -2);
  for (let i = 0; i < 4; i++) k.box(0.12, 0.9, 0.1, 0x8b95a1, 0.5 + i * 0.55, 1.1, -2);
  if (level > 1) { k.box(1.6, 1, 1, C.jatiTua, w / 2 - 1.4, 0.3, 1.6); k.box(0.1, 1.2, 1, C.kunyit, w / 2 + 0.2, 1.4, 2.6); }
}

/** Rumah jamu: serambi, rak jemuran tanaman, dan deretan gentong. */
export function herbHouse(k, level) {
  const w = level > 1 ? 7.8 : 6.2;
  k.box(w, 0.4, 6, C.batu);
  k.box(w - 1, 2.3, 2.8, C.bambu, 0, 0.4, -1.4);
  k.box(1.2, 1.8, 0.1, C.daun, 0, 0.4, 0.05);
  for (const x of [-w / 2 + 0.4, w / 2 - 0.4]) k.post(0.11, 2.3, C.jatiTua, x, 0.4, 2.5);
  k.hip(w + 1, 7, 2.2, level > 1 ? 4 : 2, C.rumbia, 2.7);
  for (let i = 0; i < 3 + level; i++) k.shape('ball', 0.75, 0.9, 0.75, i % 2 ? C.bata : C.bataTua, -w / 2 + 1 + i * 1.05, 0.85, 1.5);
  for (const x of [-1.2, 1.2]) k.post(0.07, 1.5, C.bambu, w / 2 + 1, 0, x);
  k.box(0.1, 0.1, 2.8, C.bambu, w / 2 + 1, 1.4, 0);
  for (let i = 0; i < 5; i++) k.box(0.3, 0.6, 0.3, i % 2 ? C.daun : C.kunyit, w / 2 + 1, 0.8, -1.1 + i * 0.55);
}

/** Gudang saudagar: dinding papan, pintu lebar, atap pelana, serta tumpukan peti dan karung. */
export function warehouse(k, level) {
  const w = level > 1 ? 9 : 7.4, h = level > 1 ? 3.4 : 2.7;
  k.box(w, 0.35, 5.6, C.batu);
  k.box(w - 0.6, h, 4.2, C.jati, 0, 0.35, -0.5);
  k.box(2.4, 2.1, 0.12, C.jatiTua, 0, 0.35, 1.65);
  k.box(2.7, 0.18, 0.2, C.kunyit, 0, 2.5, 1.68);
  k.gable(w + 0.8, 6, level > 1 ? 2.4 : 2, level > 1 ? C.gentengTua : C.genteng, C.jati, h + 0.35);
  for (const [x, y, z] of [[-2.9, 0.35, 2.2], [-2, 0.35, 2.3], [-2.5, 1.1, 2.2]]) k.box(0.8, 0.75, 0.8, C.bambu, x, y, z);
  for (const [x, z] of [[2, 2.2], [2.8, 2], [2.5, 2.6]]) k.shape('ball', 0.95, 0.8, 0.85, C.plester, x, 0.7, z);
  if (level > 1) k.post(0.07, 3.4, C.jatiTua, w / 2 + 0.4, 0, 2.6).box(0.05, 0.9, 1.3, C.merah, w / 2 + 0.4, 2.4, 2);
}

/** Rumah jaga: menara pandang, kentongan, dan rak tombak. */
export function guardHouse(k, level) {
  const w = level > 1 ? 7.4 : 5.8;
  k.box(w, 0.4, 5.4, C.batu);
  k.box(w - 1, 2.3, 3, level > 1 ? C.bata : C.jati, 0, 0.4, -0.9);
  k.box(1.2, 1.8, 0.1, C.merah, 0, 0.4, 0.65);
  for (const x of [-w / 2 + 0.4, w / 2 - 0.4]) k.post(0.12, 2.3, C.jatiTua, x, 0.4, 2.2);
  k.hip(w + 1, 6.4, 1.9, w - 3, C.gentengTua, 2.7);
  const h = level > 1 ? 6.4 : 5;
  for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) k.post(0.11, h, C.jatiTua, -w / 2 - 1.2 + x, 0, -1 + z);
  k.box(2.1, 0.9, 2.1, C.jati, -w / 2 - 1.2, h - 1, -1);
  k.at0(-w / 2 - 1.2, 0, -1).hip(2.9, 2.9, 1.1, 0.3, C.ijuk, h + 0.6);
  k.at0(w / 2 + 1.2, 0, 1);
  for (let i = 0; i < 4; i++) k.post(0.05, 2.3, C.bambu, w / 2 - 1.6 + i * 0.35, 0.4, 0.8);
  k.post(0.06, 1.7, C.jatiTua, w / 2 - 0.2, 0.4, 2).shape('tube', 0.35, 0.9, 0.35, C.sogan, w / 2 - 0.2, 1.5, 2.2);
}

/** Rawa: genangan, pohon mati, dan pondok panggung yang tersembunyi. */
export function swamp(k) {
  for (const [x, z, s] of [[-6, -3, 9], [3, -6, 8], [5, 3, 6], [-4, 5, 7]]) k.shape('tube', s, 0.08, s * 0.8, 0x3d5a4c, x, 0.05, z);
  for (const [x, z, h] of [[-9, -6, 5], [7, -8, 6], [8, 5, 4.4], [-8, 7, 5.2], [0, -9, 5.6]]) {
    k.post(0.24, h, 0x4a4038, x, 0, z);
    k.shape('box', 2.2, 0.14, 0.14, 0x4a4038, x + 0.7, h * 0.75, z, 0, 0.6, 0.5).shape('box', 1.7, 0.12, 0.12, 0x4a4038, x - 0.6, h * 0.6, z, 0, 0.3, -0.6);
  }
  for (const x of [-1.8, 1.8]) for (const z of [-4.4, -1.6]) k.post(0.13, 1.3, C.jatiTua, x, 0, z);
  k.box(4.6, 0.2, 3.8, C.jatiTua, 0, 1.2, -3);
  k.box(3.6, 1.8, 2.6, 0x5a4a38, 0, 1.4, -3.3);
  k.box(0.9, 1.4, 0.1, 0x1d1a18, 0, 1.4, -1.95);
  k.at0(0, 0, -3).hip(5.2, 4.4, 1.7, 2, C.ijuk, 3.2);
  k.at0(0, 0, 3);
  for (let i = 0; i < 14; i++) k.box(0.12, 1.3 + (i % 3) * 0.3, 0.12, i % 2 ? 0x6f7d3f : 0x586b3a, -8 + i * 1.25, 0, 6 + (i % 4) * 0.7);
}

export function mine(k) {
  k.box(16, 0.1, 15, 0x9a8f7c);
  for (const [x, z, s, h] of [[-4.5, -5, 8, 7], [3.5, -5.5, 9, 8.5], [0, -8, 11, 10.5], [-7.5, -1, 4.5, 3.4], [7.5, -1.5, 4.5, 3.8]]) k.shape('ball', s, h, s * 0.9, h > 7 ? 0x7d766c : 0x8b8377, x, h * 0.22, z);
  k.box(3, 2.8, 0.6, 0x1d1a18, 0, 0, -1.9);
  for (const x of [-1.6, 1.6]) k.post(0.2, 3, C.jatiTua, x, 0, -1.5);
  k.box(4, 0.4, 0.5, C.jatiTua, 0, 3, -1.5);
  for (const [x, z] of [[-3, 2.2], [-2.2, 2.8], [3.2, 2], [4, 2.9], [3.6, 2.5]]) k.shape('ball', 1.1, 0.9, 1.1, 0x9a5a3c, x, 0.35, z);
  k.box(1.5, 0.7, 1, C.jati, 1, 0.3, 1.2);
}

export function forest(k) {
  const spots = [[-6, -6], [-2, -7], [3, -6], [7, -3], [7, 2], [6, 7], [1, 8], [-4, 7], [3, 3], [-1, -3], [5, -8], [8, 6]];
  spots.forEach(([x, z], i) => {
    const h = 6 + (i % 4);
    k.post(0.3, h, C.jati, x, 0, z);
    k.shape('ball', 3.6, 3, 3.6, i % 2 ? 0x4b7434 : 0x5d8a3f, x, h, z).shape('ball', 2.4, 2.2, 2.4, C.daun, x + 0.7, h + 1.2, z - 0.4);
  });
  for (let i = 0; i < 5; i++) k.shape('tube', 0.6, 3, 0.6, C.jati, -4.5 + (i % 3) * 0.65, 0.3 + (i > 2 ? 0.55 : 0), 2, Math.PI / 2, 0, 0);
  for (const [x, z] of [[-3, -1], [1, 5]]) k.post(0.35, 0.5, C.jatiTua, x, 0, z);
}

export function herbSlope(k) {
  const leaf = [C.daun, C.daunMuda, 0x3f7a52, C.kunyit];
  for (let row = 0; row < 4; row++) {
    k.box(17, 0.5 + row * 0.75, 2.8, row % 2 ? 0x7f6a45 : 0x8c7750, 0, 0, -2.4 - row * 2.8);
    for (let i = 0; i < 11; i++) k.shape('ball', 0.8, 0.9, 0.8, leaf[(row + i) % 4], -7.4 + i * 1.48, 0.8 + row * 0.75, -2.4 - row * 2.8);
  }
  for (const x of [-6, 6]) k.box(1, 0.8, 0.8, C.bambu, x, 0, 1.2);
}
