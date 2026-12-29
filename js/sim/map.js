// Peta Bandar Tirtawangi: graf jalan, tempat, dan rute terpendek (A*).
export const warp = (x, z) => [x + 2 * Math.sin(z * 0.08), z + 1.6 * Math.sin(x * 0.07)];

export const NODES = new Map(); // id -> {id, x, z, links: [id]}
export const STREETS = []; // pasangan id, dipakai untuk menggambar jalan
const id = (x, z) => `${x},${z}`;

function node(x, z) {
  const key = id(x, z);
  if (!NODES.has(key)) {
    const [wx, wz] = warp(x, z);
    NODES.set(key, { id: key, x: wx, z: wz, links: [] });
  }
  return key;
}
function link(a, b, width = 3.4) {
  if (NODES.get(a).links.includes(b)) return;
  NODES.get(a).links.push(b);
  NODES.get(b).links.push(a);
  if (width) STREETS.push([a, b, width]);
}
function line(points, width) {
  for (let i = 1; i < points.length; i++) link(node(...points[i - 1]), node(...points[i]), width);
}
const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

const ROWS = [-28, 4, 32];
for (const z of ROWS) line(range(-60, 60, 10).map((x) => [x, z]), 3.6);
const COLUMN = [-28, -20, -12, -4, 4, 11, 18, 25, 32];
for (const x of [-40, 40]) line(COLUMN.map((z) => [x, z]), 3.2);
line([-64, -52, -40, ...COLUMN, 42, 52, 62].map((z) => [0, z]), 5);
for (const s of [-1, 1]) {
  line([[20 * s, -28], [20 * s, -20], [20 * s, -12], [20 * s, -4], [20 * s, 4]], 3);
  line([[0, -12], [10 * s, -12], [20 * s, -12]], 3);
  line([[40 * s, 32], [40 * s, 41], [46 * s, 50]], 2.2);
}

line([[-60, -28], [-68, -30], [-75, -31]], 2.6);
line([[60, 4], [68, 5], [75, 6]], 2.6);
line([[-60, 32], [-68, 36], [-75, 40]], 1.8);
line([[0, 62], [4, 69], [11, 75]], 2.6);
for (const s of [-1, 1]) line([[0, -40], [6 * s, -41], [12 * s, -41]], 2.4);

// x/z di sini adalah titik peta sebelum `warp`.
export const PLACES = {
  dermaga: { name: 'Dermaga', x: 0, z: -58, node: id(0, -52), spread: 3 },
  pasar: { name: 'Pasar Tirtawangi', x: 20, z: -12, node: id(20, -12), spread: 5 },
  balai: { name: 'Balai Kota', x: -20, z: -12, node: id(-20, -12), spread: 5 },
  tambang: { name: 'Tambang Besi', x: -79, z: -31, node: id(-75, -31), spread: 3.5 },
  hutan: { name: 'Hutan Jati', x: 80, z: 6, node: id(75, 6), spread: 5 },
  rawa: { name: 'Rawa Kelam', x: -80, z: 43, node: id(-75, 40), spread: 3.5 },
  lereng: { name: 'Lereng Gunung', x: 13, z: 79, node: id(11, 75), spread: 5 },
};
// Setiap bidang punya satu usaha milik warga dan satu lahan yang bisa dibeli pemain.
export const LOTS = {
  sawahBarat: { field: 'tani', owner: 'Ki Wiguna', name: 'Sawah Ki Wiguna', x: -46, z: 51, node: id(-46, 50), spread: 6 },
  warungSari: { field: 'kuliner', owner: 'Mbok Sari', name: 'Warung Mbok Sari', x: -10, z: 11.5, node: id(-10, 4), spread: 2 },
  jamuKencana: { field: 'jamu', owner: 'Nyi Kencana', name: 'Rumah Jamu Nyi Kencana', x: 31, z: -20, node: id(30, -28), spread: 2 },
  bengkelRangga: { field: 'besi', owner: 'Ki Rangga', name: 'Bengkel Ki Rangga', x: -31, z: -20, node: id(-30, -28), spread: 2 },
  gudangRatna: { field: 'dagang', owner: 'Nyi Ratna', name: 'Gudang Nyi Ratna', x: -12, z: -45.4, node: id(-12, -41), spread: 2 },
  jagaSura: { field: 'jaga', owner: 'Ki Sura', name: 'Rumah Jaga Ki Sura', x: -33.5, z: -4, node: id(-30, 4), spread: 2, face: 0 },
  lahanTani: { field: 'tani', name: 'Lahan timur', x: 46, z: 51, node: id(46, 50), spread: 6 },
  lahanKuliner: { field: 'kuliner', name: 'Kavling jalan besar', x: 10, z: 11.5, node: id(10, 4), spread: 2 },
  lahanJamu: { field: 'jamu', name: 'Kavling barat', x: -30, z: 11.5, node: id(-30, 4), spread: 2 },
  lahanBesi: { field: 'besi', name: 'Kavling timur', x: 30, z: 11.5, node: id(30, 4), spread: 2 },
  lahanDagang: { field: 'dagang', name: 'Kavling dermaga', x: 12, z: -45.4, node: id(12, -41), spread: 2 },
  lahanJaga: { field: 'jaga', name: 'Kavling pasar', x: 33.5, z: -4, node: id(30, 4), spread: 2, face: 0 },
};

export const HOUSES = [];
const addHouses = (z, streetZ, xs) => {
  for (const x of xs) HOUSES.push({ x, z, node: id(x, streetZ), face: z < streetZ ? 1 : -1 });
};
addHouses(-36, -28, [-60, -50, -30, -20, -10, 10, 20, 30, 50, 60]);
addHouses(-20, -28, [-60, -50, 50, 60]);
addHouses(-4, 4, [-60, -50, 50, 60]);
addHouses(12, 4, [-60, -50, -20, 20, 50, 60]);
addHouses(24, 32, [-60, -50, -30, -20, -10, 10, 20, 30, 50, 60]);
addHouses(40, 32, [-20, -10, 10, 20]);
export const PLAYER_HOUSE = HOUSES.findIndex((h) => h.x === 10 && h.z === 24);

export const distance = (a, b) => {
  const p = NODES.get(a), q = NODES.get(b);
  return Math.hypot(p.x - q.x, p.z - q.z);
};

const cache = new Map();
export function findPath(from, to) {
  const key = `${from}>${to}`;
  if (cache.has(key)) return cache.get(key);
  const open = new Set([from]);
  const cost = new Map([[from, 0]]);
  const prev = new Map();
  let result = null;
  while (open.size) {
    let best = null, bestF = Infinity;
    for (const n of open) {
      const f = cost.get(n) + distance(n, to);
      if (f < bestF) { best = n; bestF = f; }
    }
    if (best === to) {
      result = [to];
      while (prev.has(result[0])) result.unshift(prev.get(result[0]));
      break;
    }
    open.delete(best);
    for (const next of NODES.get(best).links) {
      const c = cost.get(best) + distance(best, next);
      if (c < (cost.get(next) ?? Infinity) - 1e-9) {
        cost.set(next, c);
        prev.set(next, best);
        open.add(next);
      }
    }
  }
  cache.set(key, result);
  return result;
}
export const pathLength = (path) => path.slice(1).reduce((sum, n, i) => sum + distance(path[i], n), 0);

export function nearestNode(x, z) {
  let best = null, bestD = Infinity;
  for (const n of NODES.values()) {
    const d = (n.x - x) ** 2 + (n.z - z) ** 2;
    if (d < bestD) { best = n.id; bestD = d; }
  }
  return best;
}
