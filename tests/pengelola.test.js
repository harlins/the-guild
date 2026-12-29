import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RIVALS, traitOf } from '../js/data/rivals.js';
import { parse } from '../js/save/store.js';
import * as S from '../js/sim/sim.js';
import { day, lotOf, owner, run } from './bantu.js';

const boss = (s, b) => run(s, 'hire', { id: b.id, tier: 6, person: S.applicants(s, b, 6)[0].id });
const refuse = (s, type, args, why) => { const before = JSON.stringify(s), r = S.command(s, type, args); assert.equal(r.ok, false); assert.match(r.reason, why); assert.equal(JSON.stringify(s), before); };

test('hanya satu Pengelola per usaha, dan pelamarnya memang Pengelola', () => {
  const { s, b } = owner('kuliner');
  assert.ok(S.applicants(s, b, 6).slice(0, 2).every((p) => p.tier === 6));
  boss(s, b);
  assert.equal(S.managerOf(s, b).tier, 6);
  refuse(s, 'hire', { id: b.id, tier: 6, person: S.applicants(s, b, 6)[0].id }, /penuh/);
  refuse(s, 'fillSelf', { id: b.id, tier: 6 }, /penuh/);
  assert.throws(() => S.command(s, 'toggleDuty', { id: 'tidak ada', duty: 'orang' }));
  refuse(s, 'toggleDuty', { id: b.id, duty: 'terbang' }, /Tugas/);
  refuse(s, 'setReserve', { id: b.id, amount: 7 }, /Jumlah/);
});

test('Pengelola mengisi tempat kosong, dan berhenti kalau tugasnya dicabut', () => {
  const build = (duty) => {
    const { s, b } = owner('kuliner', { crew: [], money: 6000 });
    boss(s, b);
    if (!duty) run(s, 'toggleDuty', { id: b.id, duty: 'orang' });
    let did = 0;
    for (let i = 0; i < 4; i++) did += day(s).desk.length;
    return { crew: S.crewOf(s, b).length, did };
  };
  assert.ok(build(true).crew >= 6);
  assert.ok(build(true).did >= 1);
  assert.equal(build(false).crew, 1);
});

test('Pengelola tidak memakai kas cadangan', () => {
  const { s, b } = owner('kuliner', { crew: [], money: 2400 });
  boss(s, b);
  run(s, 'setReserve', { id: b.id, amount: 2000 });
  for (let i = 0; i < 3; i++) day(s);
  assert.equal(S.crewOf(s, b).length, 1);
});

test('Pengelola yang hadir menaikkan hasil usaha', () => {
  const made = (withBoss) => {
    const { s, b } = owner('besi', { money: 9000 });
    for (const d of ['orang', 'niaga', 'kawal']) run(s, 'toggleDuty', { id: b.id, duty: d });
    if (withBoss) boss(s, b);
    let good = 0;
    for (let i = 0; i < 4; i++) good += day(s).good;
    return good;
  };
  assert.ok(made(true) > made(false) * 1.08);
});

test('pembukuan tiap usaha cocok dengan laporan ronde', () => {
  const { s, b } = owner('kuliner', { money: 9000 });
  const second = S.shopById(s, run(s, 'buyShop', { lot: lotOf('besi') }).id);
  boss(s, b);
  boss(s, second);
  for (let i = 0; i < 5; i++) {
    const { ledger: l } = day(s), business = l.warung + l.pasar + l.dagang + l.pesanan + l.loak - l.bahan - l.upah - l.pesangon - l.kawal;
    assert.ok(Math.abs(b.last + second.last - business) < 4, `${b.last} + ${second.last} ≠ ${business}`);
  }
});

test('dua usaha bertahan 20 ronde tanpa disentuh', () => {
  for (const seed of [3, 11]) {
    const { s, b } = owner('kuliner', { seed, money: 3600 });
    const second = S.shopById(s, run(s, 'buyShop', { lot: lotOf('besi') }).id);
    boss(s, b);
    boss(s, second);
    const start = s.money;
    for (let i = 0; i < 20; i++) { day(s); assert.ok(!s.over); }
    assert.ok(s.money > start + 1500, `seed ${seed}: ${start} → ${s.money}`);
    assert.ok(s.done.pengelola);
  }
});

test('Ahli yang mahir naik menjadi Pengelola', () => {
  const { s, b } = owner('tani'), p = S.crewOf(s, b, 5)[0];
  Object.assign(p, { tier: 5, exp: 100 });
  run(s, 'promote', { person: p.id });
  assert.equal(S.managerOf(s, b), p);
  Object.assign(p, { exp: 100 });
  refuse(s, 'promote', { person: p.id }, /belum cukup/);
});

test('setiap bidang dipegang tepat satu wangsa', () => {
  const all = Object.values(RIVALS).flatMap((r) => r.fields);
  assert.equal(new Set(all).size, all.length);
  for (const id of Object.keys(RIVALS)) for (const f of RIVALS[id].fields) assert.equal(S.rivalOf(f), id);
});

test('hadiah dan damai menghentikan serangan', () => {
  const { s, b } = owner('kuliner', { money: 30000 });
  boss(s, b);
  refuse(s, 'truce', { rival: 'wiguna' }, /25/);
  refuse(s, 'gift', { rival: '__proto__' }, /tidak dikenal/);
  run(s, 'gift', { rival: 'wiguna' });
  refuse(s, 'gift', { rival: 'wiguna' }, /sudah dikirim/);
  for (const r of Object.values(s.rivals)) r.relation = 40;
  for (const id of Object.keys(RIVALS)) run(s, 'truce', { rival: id });
  const until = s.rivals.wiguna.truce;
  while (s.round < until) assert.ok(day(s).rivals.every((n) => n.good !== false));
});

test('hanya satu intrik per ronde, dan menyerang saat damai merusak nama baik', () => {
  const { s } = owner('tani', { money: 5000 });
  s.fame = 50;
  s.rivals.rangga.relation = 40;
  run(s, 'truce', { rival: 'rangga' });
  run(s, 'priceWar', { rival: 'rangga' });
  assert.equal(s.fame, 44);
  assert.equal(S.atTruce(s, 'rangga'), false);
  assert.equal(s.rivals.rangga.hurt, 3);
  refuse(s, 'rumour', { rival: 'kencana' }, /satu intrik/);
});

test('membajak pekerja memindahkan orangnya, kecuali yang setia', () => {
  let moved = 0, loyal = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { s, b } = owner('besi', { seed, crew: [], money: 5000 });
    const target = S.poachable(s, 'rangga').p;
    run(s, 'poach', { rival: 'rangga' });
    if (traitOf(target).loyal) { loyal++; assert.notEqual(target.job.shop, b.id); } else { moved++; assert.equal(target.job.shop, b.id); }
    assert.ok(s.rivals.rangga.relation < 0);
  }
  assert.ok(moved > 0 && moved + loyal === 12);
});

test('wangsa yang bermusuhan menolak lamaran', () => {
  const s = S.newGame({ seed: 2 });
  s.rivals.wiguna.relation = -60;
  refuse(s, 'apply', { field: 'tani' }, /tidak mau menerima/);
  run(s, 'apply', { field: 'besi' });
});

test('wangsa tidak menyerang pemain yang belum lama berusaha', () => {
  const s = S.newGame({ seed: 4 });
  for (let i = 0; i < 8; i++) assert.ok(day(s).rivals.every((n) => n.good !== false));
  s.money = 4000;
  run(s, 'buyShop', { lot: lotOf('tani') });
  for (let i = 0; i < 3; i++) assert.ok(day(s).rivals.every((n) => n.good !== false));
});

test('sasaran Penyamun hanya untuk Penyusup ke atas dan merugikan wangsa itu', () => {
  const s = S.newGame({ seed: 5 });
  run(s, 'joinGang');
  refuse(s, 'setTarget', { rival: 'kencana' }, /Penyusup/);
  Object.assign(s.player.shadow, { rank: 5, trust: 50 });
  refuse(s, 'setTarget', { rival: 'siluman' }, /tidak dikenal/);
  run(s, 'setTarget', { rival: 'kencana' });
  for (let i = 0; i < 6; i++) { s.player.shadow.wanted = 0; day(s); }
  assert.ok(s.rivals.kencana.relation < 0);
});

test('simpanan Pengelola dan wangsa utuh, dan yang rusak ditolak', () => {
  const { s, b } = owner('dagang', { money: 9000 });
  boss(s, b);
  for (let i = 0; i < 6; i++) day(s);
  assert.deepEqual(parse(JSON.stringify(s)), s);
  const twin = parse(JSON.stringify(s));
  day(s); day(twin);
  assert.deepEqual(twin, s);
  const broken = [
    (x) => { x.shops.at(-1).duty = ['terbang']; }, (x) => { x.shops.at(-1).reserve = 5; }, (x) => { x.shops.at(-1).last = null; }, (x) => { x.shops.at(-1).did = [1]; },
    (x) => { delete x.rivals.rangga; }, (x) => { x.rivals.rangga.relation = 900; }, (x) => { x.rivals.wiguna.war = -1; }, (x) => { x.player.shadow.target = 'siluman'; }, (x) => { x.plotted = 'x'; },
  ];
  for (const spoil of broken) { const x = structuredClone(s); spoil(x); assert.throws(() => parse(JSON.stringify(x)), /rusak/, spoil.toString()); }
});
