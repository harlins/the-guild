// Gerak di graf jalan. Pejalan: {node, path: [id], leg, dist, speed}
import { NODES, distance, findPath, pathLength } from './map.js';

export const isMoving = (w) => w.path.length > 1;

export function walkTo(w, target) {
  if (!isMoving(w)) {
    w.path = w.node === target ? [] : [...findPath(w.node, target)];
    w.leg = 0;
    w.dist = 0;
    return;
  }
  // Sedang di tengah ruas: lanjut atau putar balik, pilih yang lebih dekat.
  const a = w.path[w.leg], b = w.path[w.leg + 1], len = distance(a, b);
  const ahead = findPath(b, target), back = findPath(a, target);
  if (len - w.dist + pathLength(ahead) <= w.dist + pathLength(back)) {
    w.path = [a, ...ahead];
  } else {
    w.path = [b, ...back];
    w.dist = len - w.dist;
  }
  w.leg = 0;
}

/** Maju satu menit. Mengembalikan true tepat saat tiba. */
export function step(w) {
  if (!isMoving(w)) return false;
  let left = w.speed;
  while (left > 0) {
    const len = distance(w.path[w.leg], w.path[w.leg + 1]);
    if (w.dist + left < len) { w.dist += left; return false; }
    left -= len - w.dist;
    w.dist = 0;
    w.leg++;
    if (w.leg >= w.path.length - 1) {
      place(w, w.path[w.path.length - 1]);
      return true;
    }
  }
  return false;
}

export function place(w, nodeId) {
  w.node = nodeId;
  w.path = [];
  w.leg = 0;
  w.dist = 0;
}

/** Posisi dunia; `extra` menit dipakai grafis untuk interpolasi antar-tick. */
export function position(w, extra = 0) {
  if (!isMoving(w)) { const n = NODES.get(w.node); return { x: n.x, z: n.z, angle: null }; }
  let leg = w.leg, d = w.dist + w.speed * extra;
  let len = distance(w.path[leg], w.path[leg + 1]);
  while (d > len && leg < w.path.length - 2) { d -= len; leg++; len = distance(w.path[leg], w.path[leg + 1]); }
  const a = NODES.get(w.path[leg]), b = NODES.get(w.path[leg + 1]), t = Math.min(1, d / len);
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, angle: Math.atan2(b.x - a.x, b.z - a.z) };
}
