import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from '../js/save/store.js';
import * as S from '../js/sim/sim.js';

function midGame() {
  const s = S.newGame({ seed: 5 });
  S.command(s, 'build', { lot: 'kavlingPasar' });
  for (const b of s.buildings) S.command(s, 'hire', { id: b.id, person: S.candidates(s)[0].id });
  for (let i = 0; i < 1500; i++) S.tick(s);
  return s;
}

test('simpanan di tengah hari berlanjut persis sama', () => {
  const a = midGame(), b = parse(JSON.stringify(a));
  assert.deepEqual(a, b);
  for (let i = 0; i < 1500; i++) { S.tick(a); S.tick(b); }
  assert.deepEqual(a, b);
});

test('simpanan lama tanpa tingkat kesulitan dibuka sebagai Sedang', () => {
  const s = midGame();
  delete s.difficulty;
  assert.equal(parse(JSON.stringify(s)).difficulty, 'sedang');
});

test('simpanan rusak ditolak', () => {
  assert.throws(() => parse('bukan json'));
  assert.throws(() => parse('null'));
  assert.throws(() => parse('{"version":99}'));
  const breakIt = [
    (s) => { s.money = 'banyak'; }, (s) => { s.player.node = 'antah'; }, (s) => { s.people[0].home = 999; },
    (s) => { s.buildings[0].type = 'istana'; }, (s) => { s.buildings[0].stock.emas = 5; }, (s) => { s.people[1].job = 12345; },
    (s) => { delete s.market.beras; }, (s) => { s.news = 77; }, (s) => { s.log = [null]; }, (s) => { s.difficulty = 'toString'; },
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
