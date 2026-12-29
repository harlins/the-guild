import assert from 'node:assert/strict';
import { LOTS } from '../js/sim/map.js';
import * as S from '../js/sim/sim.js';

export function day(s) {
  let r;
  do {
    r = S.tick(s);
    if (s.event !== null && !S.command(s, 'answer', { option: 0 }).ok) run(s, 'answer', { option: 1 });
  } while (!r);
  return r;
}
export const run = (s, type, args) => { const r = S.command(s, type, args); assert.ok(r.ok, r.reason); return r; };
export const lotOf = (field) => Object.keys(LOTS).find((l) => LOTS[l].field === field && !LOTS[l].owner);
export function owner(field = 'tani', { seed = 7, money = 3000, difficulty = 'sedang', crew = [1, 2, 3, 4, 5] } = {}) {
  const s = S.newGame({ seed, difficulty });
  s.money = money;
  const { id } = run(s, 'buyShop', { lot: lotOf(field) }), b = S.shopById(s, id);
  for (const tier of crew) run(s, 'hire', { id, tier, person: S.applicants(s, b, tier).find((p) => p.tier === tier).id });
  return { s, b };
}
