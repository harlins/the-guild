import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from '../js/save/store.js';
import * as S from '../js/sim/sim.js';

const skip = (s, minutes) => { for (let i = 0; i < minutes; i++) { S.tick(s); if (s.event !== null) S.command(s, 'answer', { option: 1 }); } };
function midGame() {
  const s = S.newGame({ seed: 5 });
  s.money = 2000;
  const { id } = S.command(s, 'buyShop', { lot: 'lahanJamu' });
  for (const tier of [1, 2, 4]) S.command(s, 'hire', { id, tier, person: S.applicants(s, S.shopById(s, id), tier)[0].id });
  S.command(s, 'apply', { field: 'besi' });
  skip(s, 1500);
  return s;
}

test('simpanan di tengah hari berlanjut persis sama', () => {
  const a = midGame(), b = parse(JSON.stringify(a));
  assert.deepEqual(a, b);
  skip(a, 1500);
  skip(b, 1500);
  assert.deepEqual(a, b);
});

for (const version of [2, 3, 4]) {
  test(`simpanan versi ${version} dilanjutkan dengan bidang baru`, () => {
    const text = readFileSync(new URL(`./fixtures/simpanan-v${version}.json`, import.meta.url), 'utf8'), old = JSON.parse(text), s = parse(text);
    assert.equal(old.version, version);
    assert.equal(s.version, S.SAVE_VERSION);
    for (const k of ['money', 'round', 'minute', 'fame']) assert.equal(s[k], old[k]);
    assert.deepEqual(s.player.know.tani, old.player.know.tani);
    for (const field of ['dagang', 'jaga']) assert.equal(S.crewOf(s, S.employerOf(s, field)).length, 5);
    assert.deepEqual(parse(JSON.stringify(s)), s);
    assert.ok(S.command(s, 'apply', { field: 'jaga' }).ok);
    S.command(s, 'joinGang');
    skip(s, 3000);
    assert.deepEqual(parse(JSON.stringify(s)), s);
    assert.throws(() => parse(JSON.stringify({ ...old, shops: null })), /rusak/);
  });
}

test('simpanan rusak atau dari aturan lama ditolak', () => {
  assert.throws(() => parse('bukan json'));
  assert.throws(() => parse('null'));
  assert.throws(() => parse('{"version":1}'), /jenjang karier/);
  assert.throws(() => parse('{"version":99}'));
  const mine = (s) => s.shops.find((b) => !b.owner);
  const breakIt = [
    (s) => { s.money = 'banyak'; }, (s) => { s.player.node = 'antah'; }, (s) => { s.people[0].home = 999; }, (s) => { mine(s).field = 'istana'; },
    (s) => { mine(s).stock.emas = 5; }, (s) => { s.people[1].job = { shop: 9999, tier: 1 }; }, (s) => { delete s.market.beras; }, (s) => { s.news = 77; },
    (s) => { s.log = [null]; }, (s) => { s.difficulty = 'toString'; }, (s) => { s.player.know.tani = [1]; }, (s) => { s.player.job.tier = 9; },
    (s) => { s.event = 55; }, (s) => { s.shops.shift(); }, (s) => { mine(s).work[1] = { recipe: 'emas', done: 0 }; }, (s) => { s.people[2].exp = 500; },
    (s) => { mine(s).route = 'bulan'; }, (s) => { mine(s).hoard = ['nasi']; }, (s) => { mine(s).ships = [{ port: 'muara' }]; }, (s) => { s.orders = [{ shop: 1 }]; },
    (s) => { mine(s).guards = 9; }, (s) => { s.gang = -1; }, (s) => { s.player.shadow.rank = 7; }, (s) => { s.player.shadow = null; },
  ];
  for (const f of breakIt) { const s = midGame(); f(s); assert.throws(() => parse(JSON.stringify(s)), f.toString()); }
});

test('halaman: hash CSP cocok, path relatif, dan berkas three.js ada', () => {
  const root = new URL('../', import.meta.url), html = readFileSync(new URL('index.html', root), 'utf8');
  const map = html.match(/<script type="importmap">(.*?)<\/script>/s)[1];
  assert.ok(html.includes(`sha256-${createHash('sha256').update(map).digest('base64')}`));
  assert.ok(existsSync(new URL(JSON.parse(map).imports.three, root)));
  for (const [, path] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    assert.ok(!path.startsWith('/') && !path.startsWith('http'), path);
    assert.ok(existsSync(new URL(path, root)), path);
  }
});

test('PWA: daftar cache lengkap dan ikon manifest ada', () => {
  const root = new URL('../', import.meta.url), read = (f) => readFileSync(new URL(f, root), 'utf8');
  const listed = [...read('sw.js').match(/const FILES = \[(.*?)\];/s)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
  const actual = [...globSync(['css/**/*.css', 'js/**/*.js', 'vendor/**/*.js', 'icons/*.png'], { cwd: root }), 'index.html', 'icon.svg', 'manifest.webmanifest'].sort();
  assert.deepEqual(listed, actual);
  for (const { src } of JSON.parse(read('manifest.webmanifest')).icons) assert.ok(listed.includes(src), src);
});
