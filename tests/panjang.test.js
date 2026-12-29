import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIELDS } from '../js/data/careers.js';
import { GOODS, MARKET_GOODS } from '../js/data/goods.js';
import * as S from '../js/sim/sim.js';
import { day, lotOf, run } from './bantu.js';

for (const seed of [1, 2, 3]) {
  test(`semua usaha selama 40 ronde tetap waras (seed ${seed})`, () => {
    const s = S.newGame({ seed });
    s.money = 12000;
    for (const field of Object.keys(FIELDS)) {
      const { id } = run(s, 'buyShop', { lot: lotOf(field) });
      for (let tier = 1; tier <= 5; tier++) { const [p] = S.applicants(s, S.shopById(s, id), tier); if (p) run(s, 'hire', { id, tier, person: p.id }); }
    }
    for (let i = 0; i < 40 && !s.over; i++) {
      if (i === 5) for (const b of S.ownShops(s)) S.command(s, 'upgrade', { id: b.id });
      day(s);
      for (const g of MARKET_GOODS) assert.ok(s.market[g] >= 1 && s.market[g] < GOODS[g].market * 5, `${g} ${s.market[g]}`);
      for (const b of S.ownShops(s)) assert.ok(Object.values(b.stock).every((n) => Number.isInteger(n) && n >= 0), JSON.stringify(b.stock));
      assert.ok(Number.isInteger(s.money) && s.fame >= 0 && s.fame <= 100);
    }
    assert.equal(s.over, false);
  });
}
