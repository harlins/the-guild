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

export function emptyLot(k, kind) {
  const [w, d] = kind === 'sawah' ? [24, 17] : [7, 6];
  k.box(w, 0.12, d, kind === 'sawah' ? 0x93894f : C.tanah);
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
