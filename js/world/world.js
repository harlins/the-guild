// Adegan three.js: kamera, cahaya siang-malam, pemilihan objek, dan label.
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { FIELDS } from '../data/careers.js';
import { LOTS, PLACES, nearestNode, warp } from '../sim/map.js';
import { shopName } from '../sim/sim.js';
import { createPeople } from './people.js';
import { createTown } from './town.js';

const SKY = [ // menit, langit, matahari, kuat matahari, kuat ambien
  [300, 0xe7a98a, 0xffb98a, 1.1, 0.9], [420, 0xb9dcea, 0xfff0d0, 2.5, 1.5], [720, 0x9fd3ea, 0xffffff, 2.9, 1.7],
  [960, 0xb7d6df, 0xffedc4, 2.6, 1.5], [1065, 0xee9f6c, 0xff9a58, 1.8, 1.1], [1140, 0x33406f, 0x8fa4e8, 0.7, 0.8], [1380, 0x18203f, 0x8fa4e8, 0.55, 0.65],
];
const a = new THREE.Color(), b = new THREE.Color();
function skyAt(minute) {
  let i = SKY.findIndex((s) => s[0] > minute);
  if (i < 1) i = i === 0 ? 1 : SKY.length - 1;
  const p = SKY[i - 1], q = SKY[i], t = Math.min(1, Math.max(0, (minute - p[0]) / (q[0] - p[0])));
  const mix = (n) => a.set(p[n]).lerp(b.set(q[n]), t).clone();
  return { sky: mix(1), sun: mix(2), power: p[3] + (q[3] - p[3]) * t, ambient: p[4] + (q[4] - p[4]) * t };
}

export function createWorld(canvas, labelLayer, { onLot, onWalk, onPlace }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  scene.fog = new THREE.Fog(0xffffff, 150, 430);
  const camera = new THREE.PerspectiveCamera(42, 1, 1, 700);
  camera.position.set(38, 56, 78);
  const controls = new MapControls(camera, canvas);
  controls.target.set(2, 0, 4);
  controls.enableDamping = true;
  controls.dampingFactor = 0.1;
  controls.minDistance = 16;
  controls.maxDistance = 150;
  controls.maxPolarAngle = 1.32;
  controls.minPolarAngle = 0.25;

  const hemi = new THREE.HemisphereLight(0xffffff, 0x8c7a55, 1.5);
  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 10, far: 320 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.12;
  scene.add(hemi, sun, sun.target);

  const town = createTown(scene);
  const people = createPeople(scene);

  // ---------- Klik ----------
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  let down = null;
  const cast = (e, objects) => {
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    return ray.intersectObjects(objects, false)[0];
  };
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, button: e.button }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || down.button !== 0 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    const lot = cast(e, town.hits);
    if (lot) return onLot(lot.object.userData.lot);
    const spot = cast(e, [town.terrain]);
    if (spot && spot.point.z > -56) onWalk(nearestNode(spot.point.x, spot.point.z));
  });

  // ---------- Label ----------
  const labels = [];
  const addLabel = (x, z, y, className, onClick) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `label ${className}`;
    el.addEventListener('click', onClick);
    labelLayer.append(el);
    const label = { el, at: new THREE.Vector3(x, y, z) };
    labels.push(label);
    return label;
  };
  for (const [id, p] of Object.entries(PLACES)) {
    const [x, z] = warp(p.x, p.z);
    addLabel(x, z, { balai: 9, tambang: 8, hutan: 8 }[id] ?? 5, 'label-place', () => onPlace(id)).el.textContent = p.name;
  }
  const lotLabels = Object.keys(LOTS).map((id) => {
    const slot = town.lots.get(id);
    return { id, ...addLabel(slot.x, slot.z, LOTS[id].field === 'tani' ? 5 : 6.5, LOTS[id].owner ? 'label-place' : 'label-lot', () => onLot(id)) };
  });

  const point = new THREE.Vector3();
  function placeLabels(w, h) {
    for (const { el, at } of labels) {
      point.copy(at).project(camera);
      const show = point.z < 1 && Math.abs(point.x) < 1.05 && Math.abs(point.y) < 1.05;
      el.hidden = !show;
      if (show) el.style.transform = `translate(-50%, -100%) translate(${((point.x + 1) / 2) * w}px, ${((1 - point.y) / 2) * h}px)`;
    }
  }

  // ---------- Kamera papan ketik ----------
  const keys = new Set();
  const typing = (e) => e.target.closest?.('input, select, textarea, dialog');
  addEventListener('keydown', (e) => { if (!typing(e) && !e.ctrlKey && !e.metaKey) keys.add(e.key.toLowerCase()); });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());
  const move = new THREE.Vector3(), side = new THREE.Vector3();
  function pan(dt) {
    const f = (keys.has('w') || keys.has('arrowup')) - (keys.has('s') || keys.has('arrowdown'));
    const r = (keys.has('d') || keys.has('arrowright')) - (keys.has('a') || keys.has('arrowleft'));
    if (f || r) {
      camera.getWorldDirection(move).setY(0).normalize();
      side.crossVectors(move, camera.up);
      move.multiplyScalar(f).addScaledVector(side, r).multiplyScalar(dt * camera.position.distanceTo(controls.target) * 0.8);
      camera.position.add(move);
      controls.target.add(move);
    }
    const t = controls.target, x = THREE.MathUtils.clamp(t.x, -85, 85), z = THREE.MathUtils.clamp(t.z, -72, 84);
    camera.position.x += x - t.x;
    camera.position.z += z - t.z;
    t.set(x, 0, z);
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight, ratio = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    return [w, h];
  }

  let time = 0, lotKey = '';
  return {
    render(state, extra, dt, selected) {
      time += dt;
      const [w, h] = resize();
      const minute = state.minute + extra, look = skyAt(minute);
      scene.background.copy(look.sky);
      scene.fog.color.copy(look.sky);
      sun.color.copy(look.sun);
      sun.intensity = look.power;
      hemi.intensity = look.ambient;
      const day = Math.min(1, Math.max(0, (minute - 300) / 800)), angle = 0.35 + day * 2.45;
      sun.position.set(Math.cos(angle) * 110, 35 + Math.sin(angle) * 95, 60);
      town.syncLots(state.shops);
      town.animate(time, minute > 1050 || minute < 350 ? 1 : 0);
      people.sync(state, extra, dt, time);
      const key = state.shops.map((q) => q.lot + q.level).join() + selected;
      if (key !== lotKey) {
        lotKey = key;
        for (const l of lotLabels) {
          const shop = state.shops.find((q) => q.lot === l.id);
          l.el.textContent = shop ? shopName(shop) : `Kavling ${FIELDS[LOTS[l.id].field].name}`;
          l.el.classList.toggle('own', Boolean(shop && !shop.owner));
          l.el.classList.toggle('selected', selected === l.id);
        }
      }
      pan(dt);
      controls.update();
      placeLabels(w, h);
      renderer.render(scene, camera);
    },
    focus(x, z) {
      const shift = new THREE.Vector3(x, 0, z).sub(controls.target);
      controls.target.add(shift);
      camera.position.add(shift);
    },
    focusPlayer() { const p = people.playerPosition(); this.focus(p.x, p.z); },
    focusLot(id) { const s = town.lots.get(id); this.focus(s.x, s.z); },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
  };
}
