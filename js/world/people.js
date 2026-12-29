// Semua warga digambar dengan beberapa InstancedMesh: kain, badan, kepala, rambut/caping, pikulan.
import * as THREE from 'three';
import { LOTS, PLACES } from '../sim/map.js';
import { isIndoors } from '../sim/sim.js';
import { isMoving, position } from '../sim/move.js';
import { Kit } from './kit.js';

const MAX = 190;
export const CLOTH = [0x2f4a86, 0x8a5424, 0xb23a32, 0x3f7a52, 0x7a3f6d, 0xd08a2c];
const SKIN = [0x9a6540, 0xb07a4e, 0x855434];
const spread = new Map([...Object.values(PLACES), ...Object.values(LOTS)].map((p) => [p.node, p.spread]));
const hash = (n) => { const s = Math.sin(n * 78.233) * 43758.5453; return s - Math.floor(s); };

export function createPeople(scene) {
  const part = (geometry) => {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial(), MAX);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.setColorAt(0, new THREE.Color());
    scene.add(mesh);
    return mesh;
  };
  const cylinder = (a, b, h, y) => new THREE.CylinderGeometry(a, b, h, 7).translate(0, y, 0);
  const load = new Kit().at();
  load.shape('box', 2.3, 0.07, 0.07, 0xffffff, 0, 1.42, 0);
  for (const s of [-1, 1]) load.shape('tube', 0.6, 0.45, 0.6, 0xffffff, s * 1.05, 0.72, 0).shape('box', 0.03, 0.5, 0.03, 0xffffff, s * 1.05, 1.17, 0);
  const parts = {
    kain: part(cylinder(0.27, 0.36, 0.95, 0.48)),
    badan: part(cylinder(0.24, 0.3, 0.62, 1.24)),
    kepala: part(new THREE.IcosahedronGeometry(0.23, 1).translate(0, 1.78, 0)),
    rambut: part(new THREE.SphereGeometry(0.255, 7, 5, 0, 6.3, 0, 1.7).translate(0, 1.82, -0.04)),
    caping: part(new THREE.ConeGeometry(0.55, 0.3, 9).translate(0, 2.05, 0)),
    pikulan: part(load.geometry()),
    tombak: part(new Kit().at().shape('tube', 0.07, 2.6, 0.07, 0xffffff, 0.42, 1.35, 0.1).shape('cone', 0.16, 0.4, 0.16, 0xffffff, 0.42, 2.8, 0.1).geometry()),
  };
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.85, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.9 }));
  ring.position.y = 0.14;
  scene.add(ring);

  const seen = new Map(); // posisi halus per orang
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), size = new THREE.Vector3(), c = new THREE.Color();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);

  function sync(state, extra, dt, time) {
    const list = [{ key: 'pemain', w: state.player, body: state.player.body, cloth: CLOTH[state.player.colour], seed: 3, player: true }];
    for (const p of state.people) if (!isIndoors(p)) list.push({ key: p.id, w: p, body: p.body, cloth: CLOTH[p.id % 6], seed: p.id, hat: p.job && p.goal === 'kerja' && p.field !== 'jaga', spear: p.job && p.goal === 'kerja' && p.field === 'jaga' });
    for (const b of state.shops) if (b.porter.trip) list.push({ key: `kuli${b.id}`, w: b.porter, body: 0, cloth: CLOTH[1], seed: b.id + 90, hat: true, load: true });
    for (const b of state.shops) if (b.porter.trip) for (let i = 0; i < b.guards; i++) list.push({ key: `kawal${b.id}.${i}`, w: b.porter, body: 0, cloth: CLOTH[2], seed: b.id * 5 + i + 200, spear: true });

    const live = new Set();
    list.slice(0, MAX).forEach((e, i) => {
      const moving = isMoving(e.w), to = position(e.w, extra);
      const r = moving ? 0.8 : e.player ? 1.6 : spread.get(e.w.node) ?? 1.6;
      const tx = to.x + (hash(e.seed) - 0.5) * 2 * r, tz = to.z + (hash(e.seed + 40) - 0.5) * 2 * r;
      let s = seen.get(e.key);
      if (!s || Math.hypot(s.x - tx, s.z - tz) > 25) s = { x: tx, z: tz, a: hash(e.seed) * 6 };
      const ease = 1 - Math.exp(-dt * 7), dx = tx - s.x, dz = tz - s.z;
      if (Math.hypot(dx, dz) > 0.03) {
        const turn = Math.atan2(dx, dz) - s.a;
        s.a += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease;
      }
      s.x += dx * ease;
      s.z += dz * ease;
      seen.set(e.key, s);
      live.add(e.key);

      const bob = moving ? Math.abs(Math.sin(time * 9 + e.seed)) * 0.1 : 0;
      q.setFromAxisAngle(up, s.a);
      m.compose(v.set(s.x, 0.08 + bob, s.z), q, size.setScalar(e.player ? 1.18 : 1.05));
      const set = (mesh, color, show = true) => { mesh.setMatrixAt(i, show ? m : zero); mesh.setColorAt(i, c.set(color)); };
      const skin = SKIN[e.seed % 3];
      set(parts.kain, e.cloth);
      set(parts.badan, e.body || e.player ? CLOTH[(e.seed + 3) % 6] : skin);
      set(parts.kepala, skin);
      set(parts.rambut, 0x1d1815, !e.hat);
      set(parts.caping, 0xd2b56c, Boolean(e.hat));
      set(parts.pikulan, 0xb08a4a, Boolean(e.load));
      set(parts.tombak, 0x8a6a44, Boolean(e.spear));
      if (e.player) ring.position.set(s.x, 0.14, s.z);
    });
    for (const key of seen.keys()) if (!live.has(key)) seen.delete(key);
    for (const mesh of Object.values(parts)) {
      mesh.count = Math.min(MAX, list.length);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
  return { sync, playerPosition: () => ring.position };
}
