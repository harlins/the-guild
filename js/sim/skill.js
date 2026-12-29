// Keahlian: berapa banyak yang dihasilkan seseorang pada suatu jenjang, dan seberapa sering cacat.
import { FIELDS, TIERS } from '../data/careers.js';
import { traitOf } from '../data/rivals.js';

export const newKnowledge = () => Object.fromEntries(Object.keys(FIELDS).map((f) => [f, TIERS.map(() => 0)]));

/** Jenjang tertinggi yang pantas dikerjakan: satu di atas jenjang terakhir yang sudah penuh. */
export function reached(levels) {
  let t = 1;
  while (t < TIERS.length && levels[t - 1] >= 100) t++;
  return t;
}
export const isMaster = (levels) => levels.slice(0, 5).every((v) => v >= 100);

const FORCED = [null, { out: 0.45, defect: 0.25 }, { out: 0.25, defect: 0.45 }, { out: 0.12, defect: 0.65 }];

/** `top`: jenjang yang pantas; `exp`: keahlian 0-100 pada jenjang yang dikerjakan. */
export function rate(top, exp, tier) {
  const gap = Math.max(0, tier - top);
  if (gap) return { ...FORCED[Math.min(3, gap)], gap };
  const known = tier < top ? 100 : exp;
  return { out: 0.6 + 0.004 * known, defect: 0.12 * (1 - known / 100), gap };
}
export const ratePlayer = (player, field, tier) => rate(reached(player.know[field]), player.know[field][tier - 1], tier);
export function ratePerson(p, field, tier) {
  const r = p.field === field ? rate(p.tier, p.exp, tier) : rate(1, 0, tier), t = traitOf(p);
  return { out: r.out * t.out, defect: Math.min(0.9, r.defect * t.defect), gap: r.gap };
}
