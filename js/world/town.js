// Kota: medan, laut, jalan, rumah, dan usaha pemain.
import * as THREE from 'three';
import { HOUSES, LOTS, NODES, PLACES, PLAYER_HOUSE, STREETS, warp } from '../sim/map.js';
import { C, KIT_MATERIAL, Kit } from './kit.js';
import * as M from './models.js';

const seeded = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const SHORE = -49;

function ground(scene) {
  const g = new THREE.PlaneGeometry(420, 300, 84, 60).rotateX(-Math.PI / 2).toNonIndexed();
  const pos = g.attributes.position, colors = [];
  const height = (x, z) => {
    if (z < SHORE) return -Math.min(3, (SHORE - z) * 0.35);
    const edge = Math.max(0, Math.abs(x) - 90, z - 90);
    return edge ? Math.min(16, edge * 0.16) * (0.6 + 0.8 * seeded(Math.round(x) * 3 + Math.round(z) * 7)) : 0;
  };
  for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i) + 60) - 0.04), pos.setZ(i, pos.getZ(i) + 60);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 3) {
    const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    c.set(z < SHORE + 5 ? C.pasir : pos.getY(i) > 2 ? C.daun : C.rumput).multiplyScalar(0.93 + 0.12 * seeded(i));
    for (let j = 0; j < 3; j++) colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, KIT_MATERIAL);
  mesh.receiveShadow = true;
  mesh.name = 'ground';
  scene.add(mesh);
  return mesh;
}

function streets(k) {
  for (const [a, b, w] of STREETS) {
    const p = NODES.get(a), q = NODES.get(b);
    const len = Math.hypot(q.x - p.x, q.z - p.z);
    k.at((p.x + q.x) / 2, 0, (p.z + q.z) / 2, Math.atan2(q.x - p.x, q.z - p.z));
    k.box(w, w > 4 ? 0.1 : 0.07, len, w > 4 ? 0xc2a878 : C.tanah);
  }
  for (const n of NODES.values()) k.at(n.x, 0, n.z).shape('tube', 3.4, 0.05, 3.4, C.tanah, 0, 0.02, 0);
}

function scatterTrees(k) {
  const blocked = [...HOUSES, ...Object.values(PLACES), ...Object.values(LOTS)].map((p) => {
    const [x, z] = warp(p.x, p.z);
    return { x, z, r: p.field === 'tani' ? 17 : p === PLACES.pasar || p === PLACES.balai ? 12 : 6.5 };
  });
  for (const n of NODES.values()) blocked.push({ x: n.x, z: n.z, r: 5.5 });
  for (let i = 0; i < 420; i++) {
    const x = (seeded(i + 1) - 0.5) * 210, z = SHORE + 3 + seeded(i + 900) * 165;
    if (blocked.some((b) => Math.hypot(b.x - x, b.z - z) < b.r)) continue;
    const outside = Math.max(0, Math.abs(x) - 90, z - 90);
    k.at(x, outside * 0.13, z, seeded(i + 50) * 6);
    if (z < SHORE + 14 || i % 3 === 0) M.palm(k, 4.5 + seeded(i + 70) * 3, 0.5 + seeded(i + 80));
    else M.tree(k, 0.7 + seeded(i + 60) * 0.6, i % 2 ? C.daun : 0x5d8a3f);
  }
}

export function createTown(scene) {
  const terrain = ground(scene);
  const k = new Kit();
  streets(k);
  HOUSES.forEach((h, i) => {
    const [x, z] = warp(h.x, h.z);
    k.at(x, 0, z, h.face > 0 ? 0 : Math.PI);
    if (i === PLAYER_HOUSE) M.playerHouse(k); else M.house(k, Math.floor(seeded(i + 11) * 12));
  });
  const put = (p, ry = 0) => { const [x, z] = warp(p.x, p.z); return k.at(x, 0, z, ry); };

  put(PLACES.balai).box(20, 0.08, 15, 0xc9b58a);
  M.hall(put(PLACES.balai));
  put(PLACES.pasar).box(18, 0.1, 15, 0xc9b58a);
  const cloths = [C.nila, C.merah, C.kunyit, C.putih, C.sogan, C.daun];
  const wares = [[C.kunyit, C.merah], [C.putih], [C.daunMuda, C.daun], [C.sogan, C.kunyit]];
  let s = 0;
  for (const dz of [-5, 5]) for (const dx of [-6.4, -2.7, 2.7, 6.4]) {
    M.stall(put({ x: PLACES.pasar.x + dx, z: PLACES.pasar.z + dz }, dz > 0 ? Math.PI : 0), cloths[s % 6], wares[s % 4]);
    s++;
  }
  M.mine(put(PLACES.tambang, Math.PI / 2));
  M.forest(put(PLACES.hutan));
  M.herbSlope(put(PLACES.lereng, Math.PI));
  M.swamp(put(PLACES.rawa, Math.PI / 2));
  M.gate(put({ x: 0, z: 62 }));

  // Dermaga
  const [dx, dz] = warp(0, -58);
  k.at(dx, 0, dz);
  k.box(5, 0.3, 26, C.jati, 0, 0.5, -3);
  k.box(20, 0.3, 4.4, C.jati, 0, 0.5, -14);
  for (const x of [-9, -4.5, 0, 4.5, 9]) for (const z of [-16, -12]) k.post(0.22, 4, C.jatiTua, x, -2.6, z);
  for (let i = 0; i < 7; i++) k.box(1, 1, 1, i % 2 ? C.sogan : C.bambu, -7 + i * 0.9 + (i > 3 ? 6 : 0), 0.8, -13.4 - (i % 2) * 1.1);
  scatterTrees(k);
  scene.add(k.mesh());

  // Gunung di selatan
  const hill = new Kit();
  for (const [x, z, w, h] of [[-70, 300, 190, 95], [70, 330, 230, 70], [190, 290, 170, 46], [-190, 290, 170, 40]]) hill.at().shape('cone', w, h, w, 0x5f7f78, x, h / 2 - 4, z);
  scene.add(hill.mesh(false));

  // Laut dan perahu
  const water = new THREE.Mesh(new THREE.PlaneGeometry(700, 330, 60, 30).rotateX(-Math.PI / 2),
    new THREE.MeshPhongMaterial({ color: C.air, shininess: 60, flatShading: true, transparent: true, opacity: 0.93 }));
  water.position.set(0, -0.55, SHORE - 163);
  scene.add(water);
  const rest = water.geometry.attributes.position.array.slice();
  const boats = [[-15, -76, 0.2, true], [16, -74, 2.9, true], [-34, -62, 0.7], [34, -60, 2], [-52, -72, 1.2], [58, -84, 0.3, true]].map(([x, z, ry, big]) => {
    const b = new Kit();
    M.boat(b.at(), big);
    const mesh = b.mesh();
    mesh.position.set(x, -0.7, z);
    mesh.rotation.y = ry;
    scene.add(mesh);
    return mesh;
  });

  // Obor
  const lamps = new Kit();
  for (const n of NODES.values()) if (n.links.length > 2) { k.at(); lamps.at(n.x + 2.4, 0, n.z + 2.4).post(0.07, 2, C.jatiTua, 0, 0, 0); }
  scene.add(lamps.mesh());
  const fires = [...NODES.values()].filter((n) => n.links.length > 2);
  const flame = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ color: C.api }), fires.length);
  fires.forEach((n, i) => flame.setMatrixAt(i, new THREE.Matrix4().makeTranslation(n.x + 2.4, 2.2, n.z + 2.4)));
  scene.add(flame);

  // Usaha dan kavling
  const lots = new Map();
  for (const [id, lot] of Object.entries(LOTS)) {
    const [x, z] = warp(lot.x, lot.z);
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = lot.face ?? (lot.node.endsWith(',4') ? Math.PI : lot.node.endsWith(',-28') ? Math.PI : 0);
    scene.add(group);
    const big = lot.field === 'tani';
    const hit = new THREE.Mesh(new THREE.BoxGeometry(big ? 25 : 8, big ? 3 : 6, big ? 18 : 7), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(x, big ? 1.5 : 3, z);
    hit.userData.lot = id;
    scene.add(hit);
    lots.set(id, { group, hit, look: null, x, z });
  }

  function syncLots(shops) {
    for (const [id, slot] of lots) {
      const b = shops.find((q) => q.lot === id), look = b ? `${b.field}${b.level}` : 'kosong';
      if (slot.look === look) continue;
      slot.look = look;
      for (const child of [...slot.group.children]) { slot.group.remove(child); child.geometry.dispose(); }
      const kit = new Kit().at();
      if (!b) M.emptyLot(kit, LOTS[id].field);
      else if (b.field === 'kuliner') M.eatery(kit, b.level, Boolean(b.owner));
      else if (b.field === 'jamu') M.herbHouse(kit, b.level);
      else if (b.field === 'besi') M.forge(kit, b.level);
      else if (b.field === 'dagang') M.warehouse(kit, b.level);
      else if (b.field === 'jaga') M.guardHouse(kit, b.level);
      else { M.field(kit, b.level); slot.group.add(riceMesh()); }
      slot.group.add(kit.mesh());
    }
  }

  return {
    terrain, lots, syncLots,
    hits: [...lots.values()].map((l) => l.hit),
    animate(t, night) {
      const p = water.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.array[i * 3 + 1] = Math.sin(rest[i * 3] * 0.12 + t * 0.9) * 0.16 + Math.cos(rest[i * 3 + 2] * 0.17 + t * 0.7) * 0.16;
      p.needsUpdate = true;
      boats.forEach((b, i) => { b.position.y = -0.7 + Math.sin(t * 0.8 + i) * 0.12; b.rotation.z = Math.sin(t * 0.6 + i * 2) * 0.025; });
      flame.visible = night > 0.15;
      flame.material.color.set(C.api).multiplyScalar(0.8 + 0.2 * Math.sin(t * 9));
    },
  };
}

const riceMaterial = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
function riceMesh() {
  const per = 9, mesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.2, 1.1, 4), riceMaterial, M.PLOTS.length * per * per);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  let i = 0;
  M.PLOTS.forEach(([px, pz], plot) => {
    const h = 0.6 + 0.12 * plot;
    for (let a = 0; a < per; a++) for (let b = 0; b < per; b++, i++) {
      m.makeScale(1, h + seeded(i) * 0.25, 1).setPosition(px - 3.1 + a * 0.775, 0.3 + h / 2, pz - 3.2 + b * 0.8);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.set(plot % 2 ? C.padi : C.daunMuda).multiplyScalar(0.88 + seeded(i + 5) * 0.2));
    }
  });
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}
