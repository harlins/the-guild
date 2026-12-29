// Simpanan lokal di IndexedDB, plus ekspor/impor berkas JSON.
import { BUILDINGS, DIFFICULTY, GOODS, MARKET_GOODS, NEWS, PRICE_LEVELS, RECIPES } from '../data/goods.js';
import { HOUSES, LOTS, NODES } from '../sim/map.js';
import { ATTRS, SAVE_VERSION } from '../sim/sim.js';

const open = () => new Promise((resolve, reject) => {
  const req = indexedDB.open('wangsa-bandar', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('saves');
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
async function run(mode, action) {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('saves', mode), req = action(tx.objectStore('saves'));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
export const save = (state) => run('readwrite', (s) => s.put(JSON.stringify(state), 'utama'));
export const load = async () => {
  const text = await run('readonly', (s) => s.get('utama'));
  return text ? parse(text) : null;
};

/** Membaca dan memeriksa simpanan. Berkas impor bisa berasal dari mana saja. */
export function parse(text) {
  let s;
  try { s = JSON.parse(text); } catch { throw new Error('Berkas ini bukan simpanan Wangsa Bandar.'); }
  if (s?.version !== SAVE_VERSION) throw new Error('Versi simpanan tidak didukung.');
  const num = Number.isFinite, str = (v) => typeof v === 'string' && v.length <= 80;
  const need = (ok) => { if (!ok) throw new Error('Isi simpanan rusak.'); };
  const map = (o, keys, test) => need(o && typeof o === 'object' && Object.entries(o).every(([k, v]) => keys.includes(k) && test(v)));
  const goods = Object.keys(GOODS), count = (v) => num(v) && v >= 0;
  const walker = (w) => need(w && NODES.has(w.node) && Array.isArray(w.path) && num(w.leg) && num(w.dist) && w.speed > 0 && w.speed < 20
    && w.path.every((n, i) => NODES.has(n) && (i === 0 || NODES.get(w.path[i - 1]).links.includes(n)))
    && (w.path.length === 0 || (w.path.length > 1 && w.leg >= 0 && w.leg < w.path.length - 1)));

  s.difficulty ??= 'sedang'; // simpanan sebelum ada tingkat kesulitan
  need(typeof s.difficulty === 'string' && Object.hasOwn(DIFFICULTY, s.difficulty));
  need([s.rng, s.round, s.minute, s.money, s.fame, s.nextId].every(num) && s.minute >= 0 && s.minute < 1440 && NEWS[s.news]);
  need([s.people, s.buildings, s.log, s.history].every(Array.isArray) && s.people.length <= 60 && s.done && typeof s.done === 'object');
  map(s.market, goods, (v) => num(v) && v > 0);
  need(MARKET_GOODS.every((g) => g in s.market) && s.ledger && Object.values(s.ledger).every(num));
  walker(s.player);
  need(str(s.player.name) && str(s.player.wangsa) && num(s.player.age) && ATTRS.every((a) => num(s.player.attrs?.[a])));
  need([0, 1].includes(s.player.body) && [0, 1, 2, 3, 4, 5].includes(s.player.colour));
  for (const b of s.buildings) {
    need(b && num(b.id) && LOTS[b.lot]?.kind === b.type && LOTS[b.lot].node === b.node && BUILDINGS[b.type].levels[b.level - 1] && b.price in PRICE_LEVELS);
    map(b.stock, goods, count);
    map(b.limit, Object.keys(RECIPES), count);
    map(b.rules, goods, (r) => r && typeof r === 'object');
    need(Array.isArray(b.order) && b.order.every((r) => RECIPES[r]?.at === b.type) && (!b.work || (RECIPES[b.work.recipe] && num(b.work.done))));
    walker(b.porter);
    if (b.porter.trip) {
      map(b.porter.trip.load, goods, count);
      map(b.porter.trip.wants, goods, count);
      need(b.porter.trip.kind === 'pasar' || s.buildings.some((o) => o.id === b.porter.trip.from));
    }
  }
  for (const p of s.people) {
    walker(p);
    need(num(p.id) && str(p.name) && HOUSES[p.home] && num(p.skill) && str(p.goal) && ['pasar', 'dermaga', 'balai'].includes(p.post));
    need(p.job === null || s.buildings.some((b) => b.id === p.job));
  }
  need(s.log.every((l) => l && typeof l.text === 'string' && num(l.round) && num(l.minute)));
  need(s.history.every((h) => h && num(h.round) && num(h.profit) && num(h.worth)));
  return s;
}
