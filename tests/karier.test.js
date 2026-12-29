import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIELDS } from '../js/data/careers.js';
import * as S from '../js/sim/sim.js';
import { day, lotOf, owner, run } from './bantu.js';

for (const field of Object.keys(FIELDS)) {
  test(`karier ${field}: mulai miskin, naik jenjang, lalu mampu membeli usaha`, () => {
    const s = S.newGame({ seed: 5 });
    assert.equal(s.money, 20);
    assert.equal(S.command(s, 'buyShop', { lot: lotOf(field) }).ok, false);
    let best = 0;
    for (let i = 0; i < 22 && !S.ownShops(s).length; i++) {
      S.command(s, 'apply', { field });
      assert.ok(s.player.job.tier >= best);
      best = s.player.job.tier;
      day(s);
      assert.ok(s.money >= 0);
      if (s.money > S.shopCost(s, field)) run(s, 'buyShop', { lot: lotOf(field) });
    }
    assert.ok(S.ownShops(s).length === 1 && best >= 4, `jenjang ${best}, uang ${s.money}`);
    assert.ok(s.round >= 7, `terlalu cepat: ronde ${s.round}`);
  });
}

for (const field of Object.keys(FIELDS)) {
  test(`usaha ${field} bertim lengkap untung setelah hari pertama`, () => {
    const { s } = owner(field);
    let total = 0;
    day(s);
    for (let i = 0; i < 8; i++) total += day(s).profit;
    assert.ok(total > 300, `${total}`);
  });
}
