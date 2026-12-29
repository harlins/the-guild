// Alat bantu model low-poly: semua bentuk digabung menjadi satu geometri berwarna per titik.
import * as THREE from 'three';

export const C = {
  bata: 0xa8503a, bataTua: 0x86402f, genteng: 0x9c4a34, gentengTua: 0x74382b, jati: 0x7a4e2c, jatiTua: 0x54351f,
  bambu: 0xc9ad68, ijuk: 0x4a4038, rumbia: 0x9a8250, batu: 0x9b978c, plester: 0xe3d9c2, tanah: 0xb99b6b,
  rumput: 0x7c9a4e, daun: 0x4f7d3a, daunMuda: 0x86ab46, padi: 0xb9b548, nila: 0x2f4a86, sogan: 0x8a5424,
  merah: 0xb23a32, kunyit: 0xdf9f2d, putih: 0xf2ede0, pasir: 0xdcc894, air: 0x3f8f9c, api: 0xffb347,
};

const tmp = new THREE.Color();
const unit = {
  box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(),
  tube: new THREE.CylinderGeometry(0.5, 0.5, 1, 8).toNonIndexed(),
  cone: new THREE.ConeGeometry(0.5, 1, 7).toNonIndexed(),
  ball: new THREE.IcosahedronGeometry(0.5, 0),
};

export class Kit {
  constructor() { this.pos = []; this.col = []; this.base = new THREE.Matrix4(); }

  /** Titik acuan untuk bentuk berikutnya. */
  at(x = 0, y = 0, z = 0, ry = 0, scale = 1) {
    this.base.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
      new THREE.Vector3(scale, scale, scale));
    return this;
  }

  /** Geser titik acuan relatif terhadap posisinya sekarang. */
  at0(x, y, z) { this.base.multiply(new THREE.Matrix4().makeTranslation(x, y, z)); return this; }

  points(list, color, local) {
    const m = local ? this.base.clone().multiply(local) : this.base;
    const v = new THREE.Vector3();
    tmp.set(color);
    for (let i = 0; i < list.length; i += 3) {
      v.set(list[i], list[i + 1], list[i + 2]).applyMatrix4(m);
      this.pos.push(v.x, v.y, v.z);
      this.col.push(tmp.r, tmp.g, tmp.b);
    }
    return this;
  }

  shape(kind, w, h, d, color, x, y, z, rx = 0, ry = 0, rz = 0) {
    const local = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(w, h, d));
    return this.points(unit[kind].attributes.position.array, color, local);
  }

  /** Kotak yang berdiri di atas `y`. */
  box(w, h, d, color, x = 0, y = 0, z = 0, ry = 0) { return this.shape('box', w, h, d, color, x, y + h / 2, z, 0, ry); }
  post(r, h, color, x, y, z) { return this.shape('tube', r * 2, h, r * 2, color, x, y + h / 2, z); }

  /** Atap limasan (ridge > 0) atau tajug (ridge = 0). */
  hip(w, d, h, ridge, color, y = 0, x = 0, z = 0) {
    const a = [-w / 2, 0, -d / 2], b = [w / 2, 0, -d / 2], c = [w / 2, 0, d / 2], e = [-w / 2, 0, d / 2];
    const p = [-ridge / 2, h, 0], q = [ridge / 2, h, 0];
    const tris = [e, c, q, e, q, p, b, a, p, b, p, q, a, e, p, c, b, q, a, b, c, a, c, e].flat();
    return this.points(tris, color, new THREE.Matrix4().makeTranslation(x, y, z));
  }

  /** Atap pelana dengan dinding segitiga. */
  gable(w, d, h, color, wall, y = 0) {
    const s = (sx, sy, sz) => [sx * w / 2, sy * h, sz * d / 2];
    const local = new THREE.Matrix4().makeTranslation(0, y, 0);
    this.points([s(-1, 0, 1), s(1, 0, 1), s(1, 1, 0), s(-1, 0, 1), s(1, 1, 0), s(-1, 1, 0),
      s(1, 0, -1), s(-1, 0, -1), s(-1, 1, 0), s(1, 0, -1), s(-1, 1, 0), s(1, 1, 0),
      s(-1, 0, -1), s(1, 0, -1), s(1, 0, 1), s(-1, 0, -1), s(1, 0, 1), s(-1, 0, 1)].flat(), color, local);
    const k = 0.9;
    return this.points([-w * k / 2, 0, -d * k / 2, -w * k / 2, 0, d * k / 2, -w * k / 2, h * k, 0,
      w * k / 2, 0, d * k / 2, w * k / 2, 0, -d * k / 2, w * k / 2, h * k, 0], wall, local);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    return g;
  }

  mesh(shadow = true) {
    const m = new THREE.Mesh(this.geometry(), KIT_MATERIAL);
    m.castShadow = shadow;
    m.receiveShadow = true;
    return m;
  }
}
export const KIT_MATERIAL = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
