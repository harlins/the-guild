// Wangsa saingan: kekayaan, hubungan, dan intrik. Diimpor lewat sim.js, jangan langsung.
import { FIELDS } from '../data/careers.js';
import { GOODS, MARKET_GOODS, RECIPES } from '../data/goods.js';
import { RIVALS, TRUCE_ROUNDS, traitOf } from '../data/rivals.js';
import { pick, random } from './rng.js';
import { clamp, crewOf, difficultyOf, employerOf, log, managerOf, ownShops, recipesOf, shopById, shopName, slotsOf, staffed } from './sim.js';

export const newRivals = () => Object.fromEntries(Object.entries(RIVALS).map(([id, r]) => [id, { money: r.money, relation: 0, war: 0, hired: 0, hurt: 0, gift: 0, truce: 0 }]));
export const rivalOf = (field) => Object.keys(RIVALS).find((id) => RIVALS[id].fields.includes(field));
export const atTruce = (state, id) => state.rivals[id].truce >= state.round;
export const rivalWorth = (state, id) => Math.round(state.rivals[id].money + RIVALS[id].fields.reduce((sum, f) => sum + FIELDS[f].cost * (employerOf(state, f).level === 1 ? 1 : 2.3), 0));
/** Perang harga menyangkut bidang yang juga dijalani pemain. */
export const atWar = (state, field) => state.rivals[rivalOf(field)].war > 0;
export const hiredThugs = (state) => Object.values(state.rivals).some((r) => r.hired > 0);

const GRACE = 3; // ronde tenang setelah pemain membuka usaha pertama
const bend = (state, id, by) => { const r = state.rivals[id]; r.relation = clamp(r.relation + by, -100, 100); };
export { bend as changeRelation };

/** Barang jadi saingan membanjiri pasar selama perang harga. */
function flood(state, id) {
  for (const f of RIVALS[id].fields) {
    if (!ownShops(state).some((b) => b.field === f)) continue;
    for (const g of new Set(recipesOf(f).filter((r) => RECIPES[r].tier > 1).flatMap((r) => Object.keys(RECIPES[r].out)))) {
      if (MARKET_GOODS.includes(g)) state.market[g] += GOODS[g].market * 0.25;
    }
  }
}

const HOSTILE = {
  harga(state, id) {
    if (!ownShops(state).some((b) => RIVALS[id].fields.includes(b.field))) return null;
    state.rivals[id].war = 3;
    state.rivals[id].money -= 60;
    return 'membanting harga selama tiga ronde.';
  },
  bajak(state) {
    const crew = ownShops(state).flatMap((b) => crewOf(state, b));
    if (!crew.length) return null;
    const p = pick(state, crew), b = shopById(state, p.job.shop), boss = managerOf(state, b);
    const chance = traitOf(p).loyal ? 0 : 0.65 * (boss ? 0.5 : 1);
    if (random(state) >= chance) return `mencoba membujuk ${p.name}, tetapi ia menolak.`;
    p.job = null;
    return `membujuk ${p.name} keluar dari ${shopName(b)}.`;
  },
  kabar(state) {
    state.fame = clamp(state.fame - 4, 0, 100);
    return 'menyebar kabar buruk tentang Anda. Nama baik turun.';
  },
  gerombolan(state, id) {
    if (!ownShops(state).length) return null;
    state.rivals[id].hired = 3;
    state.rivals[id].money -= 90;
    return 'dikabarkan menyewa gerombolan. Kiriman Anda lebih rawan selama tiga ronde.';
  },
};

/** Satu giliran untuk setiap wangsa pada akhir ronde. Mengembalikan kabar untuk laporan. */
export function rivalsTurn(state) {
  const news = [], pace = { mudah: 0.75, sedang: 1, sulit: 1.3 }[state.difficulty];
  for (const [id, def] of Object.entries(RIVALS)) {
    const r = state.rivals[id], shops = def.fields.map((f) => employerOf(state, f));
    const size = shops.reduce((n, b) => n + (b.level === 1 ? 0.5 : 0.85), 0);
    r.money += Math.round(def.growth * pace * size * (0.6 + 0.8 * random(state)) * (r.hurt ? 0.35 : 1));
    for (const k of ['war', 'hired', 'hurt']) r[k] = Math.max(0, r[k] - 1);
    r.relation *= 0.97;

    const safe = !ownShops(state).some((b) => state.round - b.since > GRACE) || atTruce(state, id);
    const anger = safe ? 0 : clamp(0.16 - r.relation / 170, 0.02, 0.65) * (0.6 + 0.4 * difficultyOf(state).crime);
    const small = shops.find((b) => b.level === 1);
    if (random(state) < anger) {
      const bag = Object.entries(def.habits).flatMap(([k, n]) => Array(n).fill(k)), text = HOSTILE[pick(state, bag)](state, id);
      if (text) news.push({ good: false, text: `${def.name} ${text}` });
    } else if (r.relation >= 45 && random(state) < 0.2) {
      const gift = 40 + Math.floor(random(state) * 50);
      state.money += gift;
      state.ledger.lain += gift;
      bend(state, id, -6);
      news.push({ good: true, text: `${def.name} mengirim hadiah ${gift} kepeng.` });
    } else if (small && r.money > FIELDS[small.field].cost * 3.5 && random(state) < 0.2) {
      r.money -= Math.round(FIELDS[small.field].cost * 1.3);
      small.level = 2;
      news.push({ good: null, text: `${def.name} memperbesar ${shopName(small)}.` });
    }
    if (r.war) flood(state, id);
  }
  for (const n of news) log(state, n.text, n.good ? 'untung' : '');
  return news;
}

const ok = (text) => ({ ok: true, text });
const no = (reason) => ({ ok: false, reason });
function pay(state, cost) { state.money -= cost; state.ledger.lain -= cost; }
/** Satu intrik per ronde. Menyerang saat berdamai merusak nama baik. */
function plot(state, id, cost, action) {
  if (!Object.hasOwn(RIVALS, id)) return no('Wangsa tidak dikenal.');
  if (state.plotted === state.round) return no('Hanya satu intrik setiap ronde.');
  if (state.money < cost) return no('Uang belum cukup.');
  const refusal = action.check?.();
  if (refusal) return no(refusal);
  pay(state, cost);
  state.plotted = state.round;
  if (atTruce(state, id)) {
    state.rivals[id].truce = 0;
    state.fame = clamp(state.fame - 6, 0, 100);
    bend(state, id, -20);
  }
  const text = action.run();
  log(state, text);
  return ok(text);
}
/** Pekerja terbaik saingan yang cocok dengan tempat kosong di usaha pemain. */
export function poachable(state, id) {
  for (const b of ownShops(state).filter((q) => RIVALS[id].fields.includes(q.field))) {
    const list = crewOf(state, employerOf(state, b.field)).filter((p) => p.job.tier <= 5 && staffed(state, b, p.job.tier) < slotsOf(b, p.job.tier));
    if (list.length) return { b, p: list.sort((x, y) => y.job.tier - x.job.tier)[0] };
  }
  return null;
}
export const PLOTS = { hadiah: 50, kabar: 30, bajak: 80, harga: 120, damai: 100 };

export const RIVAL_COMMANDS = {
  gift(state, { rival }) {
    const r = Object.hasOwn(RIVALS, rival) && state.rivals[rival];
    if (!r) return no('Wangsa tidak dikenal.');
    if (r.gift === state.round) return no('Hadiah ronde ini sudah dikirim.');
    if (state.money < PLOTS.hadiah) return no('Uang belum cukup.');
    pay(state, PLOTS.hadiah);
    r.gift = state.round;
    bend(state, rival, 10 + state.player.attrs.tutur);
    return ok(`${RIVALS[rival].head} menerima hadiah Anda.`);
  },
  truce(state, { rival }) {
    const r = Object.hasOwn(RIVALS, rival) && state.rivals[rival];
    if (!r) return no('Wangsa tidak dikenal.');
    if (atTruce(state, rival)) return no('Perjanjian damai masih berlaku.');
    if (r.relation < 25) return no('Hubungan harus 25 atau lebih.');
    if (state.money < PLOTS.damai) return no('Uang belum cukup.');
    pay(state, PLOTS.damai);
    Object.assign(r, { truce: state.round + TRUCE_ROUNDS, war: 0, hired: 0 });
    return ok(`${RIVALS[rival].name} setuju berdamai selama ${TRUCE_ROUNDS} ronde.`);
  },
  rumour: (state, { rival }) => plot(state, rival, PLOTS.kabar, { run() {
    if (random(state) < 0.5 + 0.05 * state.player.attrs.tutur) {
      const lost = Math.round(Math.max(0, state.rivals[rival].money) * 0.06);
      state.rivals[rival].money -= lost;
      bend(state, rival, -10);
      return `Kabar buruk menyebar. ${RIVALS[rival].name} kehilangan ${lost} kepeng.`;
    }
    state.fame = clamp(state.fame - 4, 0, 100);
    bend(state, rival, -15);
    return 'Warga tahu Anda sumber kabar itu. Nama baik turun.';
  } }),
  poach: (state, { rival }) => plot(state, rival, PLOTS.bajak, {
    check: () => (poachable(state, rival) ? null : 'Anda perlu usaha di bidang mereka dengan tempat kerja kosong.'),
    run() {
      const { b, p } = poachable(state, rival), old = p.job;
      bend(state, rival, -15);
      if (traitOf(p).loyal) return `${p.name} setia kepada ${RIVALS[rival].name} dan menolak.`;
      p.job = { shop: b.id, tier: old.tier };
      const spare = state.people.filter((q) => !q.job && q.field === b.field).sort((x, y) => Math.abs(x.tier - old.tier) - Math.abs(y.tier - old.tier))[0];
      if (spare) spare.job = old;
      return `${p.name} pindah ke ${shopName(b)}.`;
    },
  }),
  priceWar: (state, { rival }) => plot(state, rival, PLOTS.harga, { run() {
    state.rivals[rival].hurt = 3;
    bend(state, rival, -15);
    return `Anda menekan harga. Pemasukan ${RIVALS[rival].name} anjlok selama tiga ronde.`;
  } }),
};
