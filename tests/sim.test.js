import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EVENTS, FIELDS, PORTS, SHADOW, TIERS } from '../js/data/careers.js';
import { DIFFICULTY, GOODS, MARKET_GOODS, RECIPES } from '../js/data/goods.js';
import { LOTS, NODES, PLACES, findPath, pathLength } from '../js/sim/map.js';
import { buy, price, sell } from '../js/sim/market.js';
import { position, step, walkTo } from '../js/sim/move.js';
import * as S from '../js/sim/sim.js';
import { day, lotOf, owner, run } from './bantu.js';
import { rate, reached } from '../js/sim/skill.js';

test('setiap bidang punya resep di jenjang 1-5, dan setiap bahan bisa didapat', () => {
  for (const field of Object.keys(FIELDS)) for (let t = 1; t <= 5; t++) assert.ok(S.recipesOf(field, t).length, `${field} ${t}`);
  for (const [name, r] of Object.entries(RECIPES)) {
    assert.ok(r.labour > 20 && r.labour < 300, `${name} ${r.labour}`);
    for (const g of Object.keys(r.in)) assert.ok(MARKET_GOODS.includes(g) || S.madeBy(r.field, g), g);
    for (const g of Object.keys(r.out)) assert.ok(GOODS[g], g);
  }
});

test('setiap titik jalan dapat dicapai', () => {
  for (const id of NODES.keys()) assert.ok(findPath(PLACES.pasar.node, id), id);
  for (const p of [...Object.values(LOTS), ...Object.values(PLACES)]) assert.ok(NODES.has(p.node), p.name);
});

test('pejalan tiba tepat waktu dan tidak meloncat saat berganti arah', () => {
  const w = { node: PLACES.dermaga.node, path: [], leg: 0, dist: 0, speed: 2 };
  walkTo(w, PLACES.lereng.node);
  const minutes = Math.ceil(pathLength(w.path) / w.speed);
  for (let i = 0; i < 7; i++) step(w);
  const before = position(w);
  walkTo(w, PLACES.pasar.node);
  const after = position(w);
  assert.ok(Math.hypot(before.x - after.x, before.z - after.z) < 1e-6);
  walkTo(w, PLACES.lereng.node);
  let n = 7;
  while (!step(w)) assert.ok(++n < minutes + 2);
  assert.equal(w.node, PLACES.lereng.node);
});

test('pasar: jual menekan harga, anggaran dipatuhi, beli-jual kilat tidak untung', () => {
  const s = S.newGame(), start = price(s, 'beras');
  sell(s, 'beras', 40);
  assert.ok(price(s, 'beras') < start);
  const { got, cost } = buy(s, 'beras', 90, 100);
  assert.ok(got > 0 && cost <= 100);
  const t = S.newGame(), bought = buy(t, 'gula', 20, 9999);
  assert.ok(sell(t, 'gula', 20) < bought.cost);
});

test('seed yang sama menghasilkan permainan yang sama', () => {
  const a = owner().s, b = owner().s;
  for (let i = 0; i < 2; i++) { day(a); day(b); }
  assert.deepEqual(a, b);
});

test('memaksakan jenjang di atas keahlian makin buruk', () => {
  const known = rate(3, 0, 3), forced = [4, 5, 6].map((t) => rate(3, 0, t));
  assert.ok(known.out > forced[0].out && forced[0].out > forced[1].out && forced[1].out > forced[2].out);
  assert.ok(known.defect < forced[0].defect && forced[0].defect < forced[1].defect && forced[1].defect < forced[2].defect);
  assert.equal(reached([100, 100, 40, 0, 0, 0]), 3);
  assert.equal(reached([0, 100, 100, 0, 0, 0]), 1);
});

test('satu usaha per bidang', () => {
  const { s } = owner('jamu', { crew: [] });
  s.money = 5000;
  for (const lot of Object.keys(LOTS).filter((l) => LOTS[l].field === 'jamu')) assert.equal(S.command(s, 'buyShop', { lot }).ok, false);
});

test('pemain tanpa keahlian menghasilkan jauh lebih sedikit daripada tukang yang ahli', () => {
  const made = (skill) => {
    const { s, b } = owner('besi', { crew: [] });
    s.player.know.besi = skill;
    run(s, 'fillSelf', { id: b.id, tier: 4 });
    s.player.focus = 'rajin';
    const r = day(s);
    return r.good;
  };
  const novice = made([0, 0, 0, 0, 0, 0]), expert = made([100, 100, 100, 100, 0, 0]);
  assert.ok(expert >= novice * 3, `${novice} ${expert}`);
});

function trader(route, options) {
  const { s, b } = owner('dagang', { money: 5000, ...options });
  run(s, 'setRoute', { id: b.id, port: route });
  return { s, b };
}

test('peti dibayar 40% di muka dan sisanya saat kapal kembali', () => {
  const { s, b } = trader('muara', { crew: [5] });
  b.stock.petiRempah = 2;
  b.off = S.recipesOf('dagang');
  const first = day(s), [ship] = b.ships;
  assert.equal(ship.count, 2);
  assert.equal(b.stock.petiRempah, 0);
  assert.equal(first.ledger.dagang, Math.round((ship.value / 0.6) * 0.4));
  ship.risk = 0;
  assert.equal(day(s).ledger.dagang, ship.value);
  assert.equal(b.ships.length, 0);
});

test('kapal melawan angin bisa terlambat, tetapi hanya sekali', () => {
  const { s, b } = trader('karang', { crew: [5] });
  b.stock.petiRempah = 1;
  b.off = S.recipesOf('dagang');
  day(s);
  const [ship] = b.ships;
  assert.equal(ship.risk, PORTS.karang.against); // ronde 1 musim hujan
  ship.risk = 1;
  for (let i = 0; i < PORTS.karang.rounds; i++) day(s);
  assert.ok(ship.late && b.ships.includes(ship));
  day(s);
  assert.equal(b.ships.includes(ship), false);
});

test('pelayaran jauh dialihkan saat kas tidak cukup, dan bisa ditahan', () => {
  const { s, b } = trader('seroja');
  b.stock.petiRempah = 1;
  s.money = 700;
  day(s);
  assert.equal(b.ships[0].port, 'muara');
  run(s, 'setRoute', { id: b.id, port: 'tahan' });
  const { length } = b.ships;
  b.stock.petiRempah = 3;
  day(s);
  assert.ok(b.ships.length <= length && b.stock.petiRempah >= 3);
});

test('timbunan dibeli saat murah dan dilepas saat mahal', () => {
  const { s, b } = trader('tahan', { crew: [] });
  run(s, 'toggleHoard', { id: b.id, good: 'besi' });
  const upTo = (minute) => { while (s.minute < minute) S.tick(s); };
  s.market.besi = GOODS.besi.market * 1.6;
  upTo(700);
  const held = b.stock.besi;
  assert.ok(held >= 3, `${held}`);
  s.market.besi = GOODS.besi.market;
  s.ledger.pasar = 0;
  upTo(760);
  assert.ok(b.stock.besi >= held, 'harga biasa: tetap disimpan');
  s.market.besi = GOODS.besi.market * 0.6;
  upTo(1000);
  assert.ok(b.stock.besi < held && s.ledger.pasar > 0);
  for (const g of ['lada', 'pala', 'garam']) run(s, 'toggleHoard', { id: b.id, good: g });
  assert.equal(S.command(s, 'toggleHoard', { id: b.id, good: 'padi' }).ok, false);
});

test('pesanan borongan dibayar sekaligus; yang terlambat menurunkan nama baik', () => {
  const { s, b } = owner('kuliner');
  const order = { shop: b.id, good: 'nasi', qty: 6, done: 0, pay: 118, due: 1, taken: false };
  s.orders = [{ ...order }];
  b.stock.nasi = 2;
  run(s, 'takeOrder', { id: b.id });
  assert.equal(s.orders[0].done, 2);
  assert.equal(b.stock.nasi, 0);
  const r = day(s);
  assert.equal(r.ledger.pesanan, 118);
  s.orders = [{ ...order, qty: 500, due: s.round, taken: true }];
  const { fame } = s, late = day(s);
  assert.ok(s.fame < fame && late.notes.some((n) => n.includes('terlambat')));
  s.orders = [{ ...order, due: 99 }];
  day(s);
  assert.ok(!s.orders.some((o) => o.due === 99), 'tawaran yang diabaikan hilang');
});

test('pengawal menurunkan bahaya, dan Rumah Jaga sendiri memurahkannya', () => {
  const { s, b } = owner('besi');
  assert.equal(S.dangerOf(s, b), 0, 'ronde pertama aman');
  s.round = 9;
  let last = Infinity;
  for (let count = 0; count <= 4; count++) {
    run(s, 'setGuards', { id: b.id, count });
    assert.ok(S.dangerOf(s, b) < last);
    last = S.dangerOf(s, b);
  }
  assert.equal(S.command(s, 'setGuards', { id: b.id, count: 5 }).ok, false);
  const full = S.guardFee(s), before = s.money;
  s.money += 3000;
  const { id } = run(s, 'buyShop', { lot: lotOf('jaga') });
  run(s, 'hire', { id, tier: 3, person: S.applicants(s, S.shopById(s, id), 3)[0].id });
  assert.ok(S.guardFee(s) < full && before > 0);
});

test('perampokan mengurangi barang dan masuk laporan', () => {
  const robbed = (count) => {
    let n = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const { s, b } = owner('besi', { seed, difficulty: 'sulit', money: 9000 });
      run(s, 'setGuards', { id: b.id, count });
      s.gang = 100;
      for (let i = 0; i < 8; i++) {
        const r = day(s);
        n += r.notes.filter((t) => t.includes('dirampok')).length;
        assert.equal(r.ledger.kawal, count * S.guardFee(s));
        assert.ok(Object.values(b.stock).every((v) => v >= 0));
      }
    }
    return n;
  };
  const without = robbed(0), withFour = robbed(4);
  assert.ok(without >= 5 && withFour < without / 2, `${without} ${withFour}`);
});

test('penyergapan melemahkan gerombolan, yang pulih tanpa Pengawal', () => {
  const { s } = owner('jaga', { money: 6000 });
  for (const r of Object.values(s.rivals)) r.truce = 99; // tanpa pembajakan penjaga
  for (let i = 0; i < 10; i++) day(s);
  assert.ok(s.gang < 40, `${s.gang}`);
  const idle = S.newGame();
  for (let i = 0; i < 10; i++) day(idle);
  assert.ok(idle.gang > 50);
});

test('Penyamun naik karena kepercayaan sambil bekerja siang', () => {
  const s = S.newGame({ seed: 2 });
  assert.equal(S.command(s, 'setNight', { night: 'tugas' }).ok, false);
  run(s, 'joinGang');
  let nights = 0;
  for (let i = 0; i < 40 && s.player.shadow.rank < SHADOW.length; i++) {
    S.command(s, 'apply', { field: 'besi' });
    run(s, 'setNight', { night: s.player.shadow.wanted > 45 ? 'sembunyi' : 'tugas' });
    const before = s.money, r = day(s);
    assert.ok(r.night?.text);
    assert.equal(s.money - before, r.profit);
    assert.ok(s.player.shadow.wanted >= 0 && s.player.shadow.wanted <= 100);
    nights++;
  }
  assert.ok(s.player.shadow.rank >= 4 && nights >= 12, `jenjang ${s.player.shadow.rank}, malam ${nights}`);
});

test('sembunyi dan suap menurunkan buron; Kepala Gerombolan tidak dirampok', () => {
  const { s, b } = owner('besi');
  run(s, 'joinGang');
  s.player.shadow.wanted = 80;
  run(s, 'setNight', { night: 'sembunyi' });
  day(s);
  assert.ok(s.player.shadow.wanted < 55);
  const { wanted } = s.player.shadow;
  run(s, 'bribe');
  assert.ok(s.player.shadow.wanted < wanted);
  s.round = 20;
  assert.ok(S.dangerOf(s, b) > 0);
  s.player.shadow.rank = SHADOW.length;
  assert.equal(S.dangerOf(s, b), 0);
});

for (const field of ['kuliner', 'dagang', 'jaga']) test(`laporan ${field} cocok dengan perubahan kas`, () => {
  const { s, b } = owner(field, { money: 5000 });
  day(s);
  for (let i = 0; i < 5; i++) {
    const before = s.money;
    if (i === 2) run(s, 'fire', { person: S.crewOf(s, b)[0].id });
    if (i === 3) run(s, 'apply', { field: 'tani' });
    const r = day(s);
    assert.equal(s.money - before, r.profit - r.ledger.bangunan);
  }
});

test('mangkir dua hari berturut-turut berujung pemecatan', () => {
  const s = S.newGame();
  run(s, 'apply', { field: 'besi' });
  for (let i = 0; i < 2; i++) {
    while (s.minute < 380) S.tick(s);
    run(s, 'walk', { node: PLACES.pasar.node });
    const r = day(s);
    assert.equal(r.ledger.gaji, 0);
  }
  assert.equal(s.player.job, null);
});

test('pindah kerja membayar upah yang sudah terkumpul tepat satu kali', () => {
  const s = S.newGame();
  run(s, 'apply', { field: 'tani' });
  while (s.minute < 700) { S.tick(s); if (s.event !== null) run(s, 'answer', { option: 1 }); }
  const owed = S.salary(s), { money } = s;
  assert.ok(owed > 0);
  run(s, 'resign');
  assert.equal(s.money, money + owed);
  assert.equal(day(s).ledger.gaji, 0);
});

test('Pengelola boleh mengganti satu bawahan per ronde', () => {
  const s = S.newGame();
  s.player.know.tani = [100, 100, 100, 100, 100, 0];
  run(s, 'apply', { field: 'tani' });
  assert.equal(s.player.job.tier, TIERS.length);
  const b = S.shopById(s, s.player.job.shop), out = S.crewOf(s, b, 2)[0], into = S.applicants(s, b, 2)[0];
  run(s, 'replace', { person: out.id, by: into.id });
  assert.equal(into.job.tier, 2);
  assert.equal(S.command(s, 'replace', { person: into.id, by: out.id }).ok, false);
  assert.ok(day(s).ledger.gaji > 100);
});

test('semua kejadian bisa dijawab walau tanpa uang', () => {
  EVENTS.forEach((e, i) => {
    const s = S.newGame();
    s.money = 0;
    s.event = i;
    assert.equal(S.tick(s), null);
    assert.ok(e.options.some((_, option) => S.command(s, 'answer', { option }).ok));
    assert.equal(s.event, null);
  });
});

test('utang besar mengakhiri permainan', () => {
  const s = S.newGame();
  s.money = DIFFICULTY.sedang.debt;
  assert.ok(day(s).over);
  assert.equal(S.tick(s), null);
});

test('tingkat kesulitan mengurutkan hasil dan bisa diganti', () => {
  const total = (difficulty) => {
    const { s } = owner('tani', { difficulty });
    let sum = 0;
    for (let i = 0; i < 6; i++) sum += day(s).profit;
    return sum;
  };
  const [mudah, sedang, sulit] = Object.keys(DIFFICULTY).map(total);
  assert.ok(mudah > sedang && sedang > sulit && sulit > 0, `${mudah} ${sedang} ${sulit}`);
  const s = S.newGame();
  run(s, 'setDifficulty', { level: 'sulit' });
  assert.equal(S.command(s, 'setDifficulty', { level: 'toString' }).ok, false);
});
