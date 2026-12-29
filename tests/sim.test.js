import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUILDINGS, DIFFICULTY, GOODS, MARKET_GOODS, RECIPES } from '../js/data/goods.js';
import { LOTS, NODES, PLACES, findPath, pathLength, distance } from '../js/sim/map.js';
import { buy, price, sell } from '../js/sim/market.js';
import { position, step, walkTo } from '../js/sim/move.js';
import * as S from '../js/sim/sim.js';

const day = (s) => { let r; do r = S.tick(s); while (!r); return r; };
const run = (s, type, args) => { const r = S.command(s, type, args); assert.ok(r.ok, r.reason); return r; };
const hire = (s, b, n = 1) => { for (let i = 0; i < n; i++) run(s, 'hire', { id: b.id, person: S.candidates(s)[0].id }); };
function shop(seed = 7, difficulty = 'sedang') {
  const s = S.newGame({ seed, difficulty });
  run(s, 'build', { lot: 'kavlingJalan' });
  for (const b of s.buildings) hire(s, b);
  return s;
}

test('semua resep memakai barang dan bangunan yang ada', () => {
  for (const r of Object.values(RECIPES)) {
    assert.ok(BUILDINGS[r.at].levels[r.level - 1]);
    for (const g of [...Object.keys(r.in), ...Object.keys(r.out)]) assert.ok(GOODS[g], g);
  }
});

test('setiap titik jalan dapat dicapai', () => {
  for (const id of NODES.keys()) assert.ok(findPath(PLACES.pasar.node, id), id);
  for (const p of [...Object.values(LOTS), ...Object.values(PLACES)]) assert.ok(NODES.has(p.node));
});

test('pejalan tiba tepat waktu dan tidak meloncat saat berganti arah', () => {
  const w = { node: PLACES.dermaga.node, path: [], leg: 0, dist: 0, speed: 2 };
  walkTo(w, LOTS.sawahBarat.node);
  const minutes = Math.ceil(pathLength(w.path) / w.speed);
  for (let i = 0; i < 7; i++) step(w);
  const before = position(w);
  walkTo(w, PLACES.pasar.node);
  const after = position(w);
  assert.ok(Math.hypot(before.x - after.x, before.z - after.z) < 1e-6);
  walkTo(w, LOTS.sawahBarat.node);
  let n = 7;
  while (!step(w)) assert.ok(++n < minutes + 2);
  assert.equal(w.node, LOTS.sawahBarat.node);
  assert.ok(distance(w.node, LOTS.sawahBarat.node) === 0);
});

test('menjual menekan harga, membeli menaikkannya, dan anggaran dipatuhi', () => {
  const s = S.newGame();
  const start = price(s, 'beras');
  sell(s, 'beras', 40);
  assert.ok(price(s, 'beras') < start);
  const { got, cost } = buy(s, 'beras', 90, 100);
  assert.ok(got > 0 && cost <= 100);
  const t = S.newGame();
  const bought = buy(t, 'gula', 20, 9999);
  assert.ok(sell(t, 'gula', 20) < bought.cost, 'membeli lalu langsung menjual tidak boleh untung');
});

test('seed yang sama menghasilkan permainan yang sama', () => {
  const a = shop(), b = shop();
  for (let i = 0; i < 3; i++) { day(a); day(b); }
  assert.deepEqual(a, b);
});

test('lima ronde: usaha terkelola untung, usaha terbengkalai rugi', () => {
  const good = shop(), idle = S.newGame({ seed: 7 });
  let last;
  for (let i = 0; i < 5; i++) { last = day(good); assert.ok(day(idle).profit < 0); }
  assert.ok(last.profit > 0);
  assert.ok(good.money > idle.money);
  assert.equal(good.player.age, 32);
  assert.equal(good.history.length, 5);
});

test('laporan cocok dengan perubahan kas', () => {
  const s = shop();
  day(s);
  for (let i = 0; i < 4; i++) { const before = s.money, r = day(s); assert.equal(s.money - before, r.profit - r.ledger.bangunan); }
});

test('utang besar mengakhiri permainan', () => {
  const s = S.newGame();
  s.money = DIFFICULTY.sedang.debt;
  assert.ok(day(s).over);
  assert.equal(S.tick(s), null);
});

test('perintah yang tidak sah ditolak tanpa mengubah kas', () => {
  const s = S.newGame();
  s.money = 10;
  assert.equal(S.command(s, 'build', { lot: 'kavlingPasar' }).ok, false);
  assert.equal(S.command(s, 'upgrade', { id: s.buildings[0].id }).ok, false);
  assert.equal(S.command(s, 'build', { lot: 'sawahBarat' }).ok, false);
  assert.equal(s.money, 10);
});

test('tingkat kesulitan mengurutkan hasil, dan yang sulit tetap bisa untung', () => {
  const total = (level) => [1, 2, 3].reduce((sum, seed) => {
    const s = shop(seed, level);
    S.command(s, 'walk', { node: LOTS.kavlingJalan.node });
    for (let i = 0; i < 12; i++) day(s);
    return sum + s.history.slice(1).reduce((a, r) => a + r.profit, 0);
  }, 0);
  const [mudah, sedang, sulit] = ['mudah', 'sedang', 'sulit'].map(total);
  assert.ok(mudah > sedang && sedang > sulit && sulit > 0, `${mudah} ${sedang} ${sulit}`);
});

test('kesulitan bisa diganti di tengah permainan', () => {
  const s = shop(), before = S.wageOf(s, s.people[0]), { money } = s;
  run(s, 'setDifficulty', { level: 'sulit' });
  assert.ok(S.wageOf(s, s.people[0]) > before);
  assert.equal(s.money, money);
  assert.equal(S.command(s, 'setDifficulty', { level: 'toString' }).ok, false);
});

for (const seed of [1, 2, 3, 4]) {
  test(`50 ronde tetap waras (seed ${seed})`, () => {
    const s = shop(seed);
    for (let i = 0; i < 50 && !s.over; i++) {
      if (i === 5) for (const b of s.buildings) S.command(s, 'upgrade', { id: b.id });
      day(s);
      for (const g of MARKET_GOODS) assert.ok(s.market[g] >= 1 && s.market[g] < GOODS[g].market * 5, `${g} ${s.market[g]}`);
      for (const b of s.buildings) {
        assert.ok(Object.values(b.stock).every((n) => Number.isInteger(n) && n >= 0));
        assert.ok(S.stored(b) <= S.levelOf(b).cap + S.levelOf(b).carry);
      }
      assert.ok(Number.isFinite(s.money) && s.fame >= 0 && s.fame <= 100);
    }
    assert.equal(s.over, false);
  });
}
