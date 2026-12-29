// Simpanan lokal di IndexedDB, plus ekspor/impor berkas JSON.
import { CRAFT_TIERS, EVENTS, FIELDS, FOCUS, MAX_GUARDS, PORTS, SHADOW, SLOTS, TIERS } from '../data/careers.js';
import { DIFFICULTY, GOODS, MARKET_GOODS, NEWS, PRICE_LEVELS, RECIPES } from '../data/goods.js';
import { DUTIES, RESERVES, RIVALS } from '../data/rivals.js';
import { HOUSES, LOTS, NODES, PLACES } from '../sim/map.js';
import { ATTRS, SAVE_VERSION, upgradeSave } from '../sim/sim.js';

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
/** Simpanan dari aturan lama tidak bisa dilanjutkan; disisihkan supaya tetap bisa diunduh. */
export const load = async () => {
  const text = await run('readonly', (s) => s.get('utama'));
  if (!text) return null;
  let version;
  try { ({ version } = JSON.parse(text)); } catch { /* parse() di bawah memberi pesan yang jelas */ }
  if (version < 2) {
    await run('readwrite', (s) => { s.put(text, 'lama'); return s.delete('utama'); });
    return null;
  }
  return parse(text);
};
export const loadOld = () => run('readonly', (s) => s.get('lama'));

/** Membaca dan memeriksa simpanan. Berkas impor bisa berasal dari mana saja. */
export function parse(text) {
  let s;
  try { s = JSON.parse(text); } catch { throw new Error('Berkas ini bukan simpanan Wangsa Bandar.'); }
  if (s?.version < 2) throw new Error('Simpanan ini dari versi sebelum ada jenjang karier dan tidak bisa dilanjutkan.');
  if (s?.version >= 2 && s.version < SAVE_VERSION) { try { upgradeSave(s); } catch { throw new Error('Isi simpanan rusak.'); } }
  if (s?.version !== SAVE_VERSION) throw new Error('Versi simpanan tidak didukung.');
  const num = Number.isFinite, str = (v) => typeof v === 'string' && v.length <= 80;
  const need = (ok) => { if (!ok) throw new Error('Isi simpanan rusak.'); };
  const map = (o, keys, test) => need(o && typeof o === 'object' && Object.entries(o).every(([k, v]) => keys.includes(k) && test(v)));
  const goods = Object.keys(GOODS), count = (v) => num(v) && v >= 0;
  const walker = (w) => need(w && NODES.has(w.node) && Array.isArray(w.path) && num(w.leg) && num(w.dist) && w.speed > 0 && w.speed < 20
    && w.path.every((n, i) => NODES.has(n) && (i === 0 || NODES.get(w.path[i - 1]).links.includes(n)))
    && (w.path.length === 0 || (w.path.length > 1 && w.leg >= 0 && w.leg < w.path.length - 1)));

  const has = (table, key) => typeof key === 'string' && Object.hasOwn(table, key);
  const tier = (t, max = TIERS.length) => Number.isInteger(t) && t >= 1 && t <= max;
  const percent = (v) => num(v) && v >= 0 && v <= 100;

  need(has(DIFFICULTY, s.difficulty));
  need([s.rng, s.round, s.minute, s.money, s.fame, s.nextId, s.eventAt].every(num) && s.minute >= 0 && s.minute < 1440 && NEWS[s.news]);
  need(s.event === null || EVENTS[s.event]);
  need([s.people, s.shops, s.log, s.history].every(Array.isArray) && s.people.length <= 130 && s.shops.length <= Object.keys(LOTS).length && s.done && typeof s.done === 'object');
  map(s.market, goods, (v) => num(v) && v > 0);
  need(MARKET_GOODS.every((g) => g in s.market) && s.ledger && Object.values(s.ledger).every(num));

  for (const b of s.shops) {
    const lot = has(LOTS, b?.lot) && LOTS[b.lot];
    need(lot && num(b.id) && lot.field === b.field && lot.node === b.node && (lot.owner ?? null) === b.owner && SLOTS[b.level - 1] && has(PRICE_LEVELS, b.price));
    map(b.stock, goods, count);
    need([b.served, b.missed, b.good, b.bad].every(count) && typeof b.swapped === 'boolean');
    need(Array.isArray(b.off) && b.off.every((r) => has(RECIPES, r)) && Array.isArray(b.hold) && b.hold.every((g) => has(GOODS, g)));
    need(b.work && Object.entries(b.work).every(([t, w]) => tier(Number(t), CRAFT_TIERS) && (w === null || (has(RECIPES, w.recipe) && num(w.done)))));
    walker(b.porter);
    if (b.porter.trip) {
      map(b.porter.trip.load, goods, count);
      map(b.porter.trip.wants, goods, count);
      need(b.porter.trip.kind === 'pasar' || s.shops.some((o) => o.id === b.porter.trip.from));
    }
  }
  for (const b of s.shops) {
    need(Array.isArray(b.hoard) && b.hoard.length <= 4 && b.hoard.every((g) => MARKET_GOODS.includes(g)) && (b.route === 'tahan' || has(PORTS, b.route)));
    need(Array.isArray(b.ships) && b.ships.every((v) => v && has(PORTS, v.port) && [v.count, v.value, v.due, v.risk].every(count) && typeof v.late === 'boolean'));
  }
  need(s.shops.every((b) => Number.isInteger(b.guards) && b.guards >= 0 && b.guards <= MAX_GUARDS && percent(b.trust) && num(b.since)));
  need(percent(s.gang) && Array.isArray(s.robbed) && s.robbed.every((t) => typeof t === 'string'));
  need(s.shops.every((b) => Array.isArray(b.duty) && b.duty.every((d) => has(DUTIES, d)) && RESERVES.includes(b.reserve) && num(b.net) && num(b.last) && num(b.trend)
    && Array.isArray(b.did) && b.did.every((t) => typeof t === 'string')));
  need(num(s.plotted) && s.rivals && Object.keys(RIVALS).every((id) => { const r = s.rivals[id]; return r && num(r.money) && num(r.relation) && Math.abs(r.relation) <= 100 && ['war', 'hired', 'hurt', 'gift', 'truce'].every((k) => count(r[k])); }));
  const dark = s.player?.shadow;
  need(dark?.target === null || has(RIVALS, dark?.target));
  need(dark && Number.isInteger(dark.rank) && dark.rank >= 0 && dark.rank <= SHADOW.length && percent(dark.trust) && percent(dark.wanted)
    && [null, 'tugas', 'sembunyi'].includes(dark.night) && (dark.last === null || typeof dark.last?.text === 'string'));
  need(Array.isArray(s.orders) && s.orders.every((o) => o && s.shops.some((b) => b.id === o.shop && !b.owner) && has(GOODS, o.good)
    && [o.qty, o.done, o.pay, o.due].every(count) && o.done < o.qty && typeof o.taken === 'boolean'));
  need(new Set(s.shops.map((b) => b.lot)).size === s.shops.length && Object.entries(LOTS).every(([id, l]) => !l.owner || s.shops.some((b) => b.lot === id)));
  const job = (j, max) => need(j === null || (j && s.shops.some((b) => b.id === j.shop) && tier(j.tier, max)));
  for (const p of s.people) {
    walker(p);
    need(num(p.id) && str(p.name) && HOUSES[p.home] && has(FIELDS, p.field) && tier(p.tier) && percent(p.exp) && str(p.goal) && has(PLACES, p.post));
    need([p.shift, p.ate, p.wait].every(num));
    job(p.job, TIERS.length);
  }
  const { player } = s;
  walker(player);
  need(str(player.name) && str(player.wangsa) && ATTRS.every((a) => num(player.attrs?.[a])) && has(FOCUS, player.focus) && num(player.absent));
  need([0, 1].includes(player.body) && [0, 1, 2, 3, 4, 5].includes(player.colour) && (player.evening === null || NODES.has(player.evening)));
  need(player.know && Object.keys(FIELDS).every((f) => Array.isArray(player.know[f]) && player.know[f].length === TIERS.length && player.know[f].every(percent)));
  need(player.today && ['minutes', 'good', 'bad', 'progress', 'turn'].every((k) => count(player.today[k])));
  job(player.job, TIERS.length);
  need(s.log.every((l) => l && typeof l.text === 'string' && num(l.round) && num(l.minute)));
  need(s.history.every((h) => h && num(h.round) && num(h.profit) && num(h.worth)));
  return s;
}
