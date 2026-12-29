// Inti simulasi: tanpa DOM dan tanpa three.js. State adalah JSON biasa.
import { BUILDINGS, DIFFICULTY, GOODS, MARKET_GOODS, NEWS, PRICE_LEVELS, RECIPES } from '../data/goods.js';
import { EPITHET, FEMALE, MALE } from '../data/names.js';
import { HOUSES, LOTS, PLACES, PLAYER_HOUSE, findPath, pathLength } from './map.js';
import { buy, flow, price, sell } from './market.js';
import { isMoving, place, step, walkTo } from './move.js';
import { pick, random } from './rng.js';

export const SAVE_VERSION = 1;
export const DAY_START = 300; // 05.00
export const DAY_END = 1380; // 23.00
export const WORK_START = 390;
export const WORK_END = 1020;
export const START_YEAR = 1450;
export const YEARS_PER_ROUND = 2;
export const difficultyOf = (state) => DIFFICULTY[state.difficulty];
export const PORTER_WAGE = 12;
export const ATTRS = ['raga', 'cekatan', 'nalar', 'tutur', 'niaga'];
export const ATTR_POINTS = 12;
export const MAX_BUILDINGS = 3;
const TOWNSFOLK = 46;

const newLedger = () => ({ warung: 0, pasar: 0, bahan: 0, upah: 0, pesangon: 0, pajak: 0, bangunan: 0 });
const walker = (node, speed) => ({ node, path: [], leg: 0, dist: 0, speed });
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function newGame({ name = 'Tirta', wangsa = 'Segara', body = 0, colour = 0, attrs = {}, seed = 1, difficulty = 'sedang' } = {}) {
  const state = {
    version: SAVE_VERSION, rng: seed >>> 0, round: 1, minute: DAY_START, difficulty, money: DIFFICULTY[difficulty].money, fame: 10,
    news: 0, nextId: 1, over: false, buildings: [], people: [], market: {}, log: [], history: [],
    ledger: newLedger(), done: {},
    player: {
      ...walker(HOUSES[PLAYER_HOUSE].node, 0), name, wangsa, body, colour, age: 22,
      attrs: Object.fromEntries(ATTRS.map((a) => [a, attrs[a] ?? 2])),
    },
  };
  state.player.speed = 2.4 + 0.15 * state.player.attrs.raga;
  for (const g of MARKET_GOODS) state.market[g] = GOODS[g].market;

  const homes = HOUSES.map((_, i) => i).filter((i) => i !== PLAYER_HOUSE);
  for (let i = 0; i < TOWNSFOLK; i++) {
    const body = i % 2;
    const home = homes[(i * 7) % homes.length];
    state.people.push({
      ...walker(HOUSES[home].node, 2 + random(state) * 0.5), id: state.nextId++, body,
      name: `${pick(state, body ? FEMALE : MALE)} ${pick(state, EPITHET)}`,
      home, skill: Math.round((0.8 + random(state) * 0.6) * 100) / 100,
      job: null, post: pick(state, ['pasar', 'pasar', 'dermaga', 'dermaga', 'balai']),
      shift: Math.floor(random(state) * 50), goal: 'rumah', ate: 0,
    });
  }
  addBuilding(state, 'sawahBarat');
  log(state, `Wangsa ${wangsa} memulai usaha di Bandar Tirtawangi.`);
  return state;
}

export function log(state, text, tone = '') {
  state.log.unshift({ round: state.round, minute: state.minute, text, tone });
  state.log.length = Math.min(state.log.length, 40);
}

// ---------- Bangunan ----------
export const levelOf = (b) => BUILDINGS[b.type].levels[b.level - 1];
export const recipesOf = (b) => Object.keys(RECIPES).filter((r) => RECIPES[r].at === b.type && RECIPES[r].level <= b.level);
export const stored = (b) => Object.values(b.stock).reduce((a, n) => a + n, 0);
export const inputsOf = (b) => [...new Set(recipesOf(b).flatMap((r) => Object.keys(RECIPES[r].in)))]
  .filter((g) => !recipesOf(b).some((r) => RECIPES[r].out[g]));
export const outputsOf = (b) => recipesOf(b).flatMap((r) => Object.keys(RECIPES[r].out));
export const workersOf = (state, b) => state.people.filter((p) => p.job === b.id);
export const buildingById = (state, id) => state.buildings.find((b) => b.id === id);
export const costOf = (state, type, level) =>
  Math.round(BUILDINGS[type].levels[level - 1].cost * (1 - 0.03 * state.player.attrs.nalar));

function addBuilding(state, lot) {
  const { kind, node } = LOTS[lot];
  const b = {
    id: state.nextId++, type: kind, lot, node, level: 1, stock: {}, work: null, order: [], limit: {},
    rules: {}, price: 'wajar', served: 0, missed: 0, sellNow: false,
    porter: { ...walker(node, 2.6), trip: null },
  };
  refreshRules(b);
  state.buildings.push(b);
  return b;
}

function refreshRules(b) {
  for (const r of recipesOf(b)) {
    if (!b.order.includes(r)) { b.order.push(r); b.limit[r] = b.type === 'warung' ? 16 : 30; }
  }
  for (const g of inputsOf(b)) b.rules[g] ??= { buy: true, target: 12, max: 0 };
  if (b.type === 'sawah') for (const g of outputsOf(b)) b.rules[g] ??= { sell: true, keep: 8, min: 0 };
}

const atWork = (state, p) => !isMoving(p) && p.goal === 'kerja' && state.minute < WORK_END;
export const presentWorkers = (state, b) => state.people.filter((p) => p.job === b.id && p.node === b.node && atWork(state, p));
export const playerAt = (state, node) => !isMoving(state.player) && state.player.node === node;
export const isOpen = (state, b) => playerAt(state, b.node) || presentWorkers(state, b).length > 0;

function produce(state, b) {
  const lvl = levelOf(b);
  let labour = presentWorkers(state, b).reduce((sum, p) => sum + p.skill, 0);
  if (playerAt(state, b.node)) labour += 0.6 + 0.15 * state.player.attrs.cekatan;
  labour *= lvl.speed;
  while (labour > 0) {
    if (!b.work) {
      const free = lvl.cap - stored(b);
      const next = b.order.find((r) => {
        const { in: needs, out } = RECIPES[r];
        const [good, qty] = Object.entries(out)[0];
        return b.limit[r] > 0 && (b.stock[good] ?? 0) + qty <= b.limit[r] && free >= qty
          && Object.entries(needs).every(([g, n]) => (b.stock[g] ?? 0) >= n);
      });
      if (!next) return;
      for (const [g, n] of Object.entries(RECIPES[next].in)) b.stock[g] -= n;
      b.work = { recipe: next, done: 0 };
    }
    const recipe = RECIPES[b.work.recipe];
    const used = Math.min(labour, recipe.labour - b.work.done);
    b.work.done += used;
    labour -= used;
    if (b.work.done >= recipe.labour - 1e-6) {
      for (const [g, n] of Object.entries(recipe.out)) b.stock[g] = (b.stock[g] ?? 0) + n;
      b.work = null;
    }
  }
}

// ---------- Kuli angkut ----------
const loadSize = (load) => Object.values(load).reduce((a, n) => a + n, 0);
const PASAR = PLACES.pasar.node;

function planTrip(state, b) {
  const { carry, cap } = levelOf(b);
  const wants = {};
  let room = Math.min(carry, cap - stored(b));
  for (const g of inputsOf(b)) {
    const rule = b.rules[g], have = b.stock[g] ?? 0;
    if (!rule.buy || have > rule.target * 0.6 || room <= 0) continue;
    wants[g] = Math.min(rule.target - have, room);
    room -= wants[g];
  }
  // Bahan dari usaha sendiri didahulukan.
  for (const other of state.buildings) {
    if (other === b || !Object.keys(wants).some((g) => (other.stock[g] ?? 0) >= 3)) continue;
    return { kind: 'ambil', from: other.id, wants, load: {}, back: false };
  }
  const load = {};
  let space = carry;
  for (const g of outputsOf(b)) {
    const rule = b.rules[g];
    if (!rule?.sell || price(state, g) < rule.min) continue;
    const extra = Math.min(space, (b.stock[g] ?? 0) - rule.keep);
    if (extra > 0) { load[g] = extra; space -= extra; }
  }
  const enough = loadSize(load) >= (b.sellNow ? 1 : 10);
  b.sellNow = false;
  if (!Object.keys(wants).length && !enough) return null;
  for (const [g, n] of Object.entries(load)) b.stock[g] -= n;
  return { kind: 'pasar', wants, load, back: false };
}

function tradeAtMarket(state, b, trip) {
  for (const [g, n] of Object.entries(trip.load)) {
    if (price(state, g) < b.rules[g].min) continue;
    const income = sell(state, g, n);
    state.money += income;
    state.ledger.pasar += income;
    log(state, `${n} ${GOODS[g].name.toLowerCase()} terjual di pasar: +${income} kepeng.`, 'untung');
    delete trip.load[g];
  }
  for (const [g, n] of Object.entries(trip.wants)) {
    const { got, cost } = buy(state, g, n, Math.max(0, state.money), b.rules[g].max);
    if (!got) continue;
    state.money -= cost;
    state.ledger.bahan += cost;
    trip.load[g] = (trip.load[g] ?? 0) + got;
  }
}

function pickUp(state, trip) {
  const from = buildingById(state, trip.from);
  for (const [g, n] of Object.entries(trip.wants)) {
    const got = Math.min(n, from?.stock[g] ?? 0);
    if (got > 0) { from.stock[g] -= got; trip.load[g] = got; }
  }
}

function porterArrives(state, b) {
  const { porter } = b, { trip } = porter;
  if (!trip.back) {
    if (trip.kind === 'pasar') tradeAtMarket(state, b, trip); else pickUp(state, trip);
    trip.back = true;
    walkTo(porter, b.node);
    return;
  }
  for (const [g, n] of Object.entries(trip.load)) b.stock[g] = (b.stock[g] ?? 0) + n;
  porter.trip = null;
}

function movePorter(state, b) {
  const { porter } = b;
  if (porter.trip) { if (step(porter)) porterArrives(state, b); return; }
  if (state.minute % 5 || state.minute < 330 || state.minute > 1110) return;
  porter.trip = planTrip(state, b);
  if (!porter.trip) return;
  walkTo(porter, porter.trip.kind === 'pasar' ? PASAR : buildingById(state, porter.trip.from).node);
}

// ---------- Warga ----------
const MEALS = [400, 690, 930]; // semuanya sebelum pekerja warung pulang
const menuOf = (b) => outputsOf(b).filter((g) => (b.stock[g] ?? 0) > 0);

function chooseMeal(state, p) {
  const news = NEWS[state.news];
  const options = [{ goal: 'rumah', u: 1 }];
  const add = (goal, node, u) => options.push({ goal, node, u: u - pathLength(findPath(p.node, node)) / 70 + (news.appetite ?? 0) });
  add('rival', PLACES.rival.node, 1.1 + difficultyOf(state).rival);
  for (const b of state.buildings) {
    if (b.type !== 'warung' || !isOpen(state, b) || !menuOf(b).length) continue;
    const host = playerAt(state, b.node) ? 0.2 + 0.08 * state.player.attrs.tutur : 0;
    add(`warung:${b.id}`, b.node, 1.4 + 0.015 * state.fame + 0.35 * (b.level - 1) + host - (PRICE_LEVELS[b.price] - 1) * 3);
  }
  const weights = options.map((o) => Math.exp(o.u * 1.6));
  let roll = random(state) * weights.reduce((a, w) => a + w, 0);
  return options.find((_, i) => (roll -= weights[i]) <= 0) ?? options[0];
}

function serve(state, b) {
  const menu = menuOf(b);
  const food = menu.filter((g) => GOODS[g].meal === 'makan');
  const drink = menu.filter((g) => GOODS[g].meal === 'minum');
  const bill = [];
  if (food.length) bill.push(pick(state, food));
  if (drink.length && (random(state) < 0.55 || !food.length)) bill.push(pick(state, drink));
  if (!bill.length) {
    b.missed++;
    state.fame = clamp(state.fame - 0.1, 0, 100);
    return;
  }
  for (const g of bill) {
    b.stock[g]--;
    const paid = Math.max(1, Math.round(GOODS[g].base * PRICE_LEVELS[b.price]));
    state.money += paid;
    state.ledger.warung += paid;
  }
  b.served++;
  state.done.dilayani = (state.done.dilayani ?? 0) + 1;
  state.fame = clamp(state.fame + (b.price === 'murah' ? 0.06 : b.price === 'wajar' ? 0.03 : 0), 0, 100);
}

function setGoal(p, goal, node) {
  p.goal = goal;
  walkTo(p, node);
}

function movePerson(state, p) {
  if (isMoving(p)) {
    if (step(p) && p.goal.startsWith('warung:')) {
      const b = buildingById(state, Number(p.goal.slice(7)));
      if (b) serve(state, b);
      p.wait = 25;
    } else if (!isMoving(p) && p.goal === 'rival') p.wait = 25;
    return;
  }
  if (p.wait > 0) { p.wait--; return; }
  const t = state.minute - p.shift;
  const working = state.minute >= WORK_START && state.minute < WORK_END;
  // Pekerja pemain sarapan dan makan siang di tempat kerja.
  if (p.ate < MEALS.length && t >= MEALS[p.ate]) {
    p.ate++;
    if (!(p.job && working)) {
      const meal = chooseMeal(state, p);
      if (meal.node) { setGoal(p, meal.goal, meal.node); return; }
    }
  }
  const home = HOUSES[p.home].node;
  if (p.job && working) {
    const { node } = buildingById(state, p.job);
    if (p.goal !== 'kerja' || p.node !== node) setGoal(p, 'kerja', node);
  } else if (!p.job && t >= 420 && t < 1000) {
    if (p.goal !== 'tempat') setGoal(p, 'tempat', PLACES[p.post].node);
  } else if (p.goal !== 'rumah') setGoal(p, 'rumah', home);
}

/** Tidak terlihat saat berada di dalam rumah. */
export const isIndoors = (p) => p.goal === 'rumah' && !isMoving(p) && p.node === HOUSES[p.home].node;

// ---------- Waktu ----------
/** Maju satu menit game. Mengembalikan laporan bila ronde berakhir. */
export function tick(state) {
  if (state.over) return null;
  state.minute++;
  step(state.player);
  for (const p of state.people) movePerson(state, p);
  for (const b of state.buildings) { produce(state, b); movePorter(state, b); }
  if (playerAt(state, PASAR) && state.minute < 1080) state.fame = clamp(state.fame + 0.005 * state.player.attrs.tutur, 0, 100);
  if (state.minute % 60 === 0) flow(state);
  return state.minute >= DAY_END ? endRound(state) : null;
}

export function netWorth(state) {
  let total = state.money;
  for (const b of state.buildings) {
    for (let l = 1; l <= b.level; l++) total += BUILDINGS[b.type].levels[l - 1].cost;
    for (const [g, n] of Object.entries(b.stock)) total += GOODS[g].base * n;
  }
  return Math.round(total);
}

function endRound(state) {
  for (const b of state.buildings) {
    const { porter } = b;
    while (porter.trip) {
      place(porter, porter.path.at(-1) ?? porter.node);
      porterArrives(state, b);
    }
    place(porter, b.node);
  }
  let wages = 0;
  for (const b of state.buildings) wages += PORTER_WAGE + workersOf(state, b).reduce((s, p) => s + wageOf(state, p), 0);
  state.ledger.upah = wages;
  const l = state.ledger;
  const before = l.warung + l.pasar - l.bahan - wages - l.pesangon;
  l.pajak = Math.round(Math.max(0, before) * difficultyOf(state).tax) + state.buildings.reduce((s, b) => s + 4 * b.level, 0);
  state.money -= wages + l.pajak;
  const profit = before - l.pajak;

  const spoiled = {};
  for (const b of state.buildings) {
    for (const g of Object.keys(b.stock)) {
      const lost = Math.ceil(b.stock[g] * GOODS[g].spoil);
      if (lost) { b.stock[g] -= lost; spoiled[g] = (spoiled[g] ?? 0) + lost; }
    }
  }
  const quit = [];
  if (state.money < difficultyOf(state).quit) {
    for (const p of state.people) if (p.job && random(state) < 0.5) { p.job = null; quit.push(p.name); }
  }
  if (profit > 0) state.done.untung = true;
  const report = {
    round: state.round, year: yearOf(state), ledger: { ...l }, profit, spoiled, quit,
    served: state.buildings.reduce((s, b) => s + b.served, 0),
    missed: state.buildings.reduce((s, b) => s + b.missed, 0),
    money: state.money, worth: netWorth(state),
  };
  state.history.push({ round: report.round, profit, money: state.money, worth: report.worth });
  if (state.money < difficultyOf(state).debt) { state.over = true; report.over = true; return report; }

  // Pagi berikutnya.
  state.round++;
  state.minute = DAY_START;
  state.player.age += YEARS_PER_ROUND;
  const habit = state.player.path.at(-1) ?? state.player.node;
  place(state.player, HOUSES[PLAYER_HOUSE].node);
  walkTo(state.player, habit); // kembali ke kegiatan kemarin
  for (const p of state.people) { place(p, HOUSES[p.home].node); p.goal = 'rumah'; p.ate = 0; p.wait = 0; }
  for (const b of state.buildings) { b.served = 0; b.missed = 0; }
  state.ledger = newLedger();
  state.fame = clamp(state.fame + (10 - state.fame) * 0.05, 0, 100);
  flow(state, 6);
  state.news = random(state) < 0.35 ? 0 : 1 + Math.floor(random(state) * (NEWS.length - 1));
  log(state, `Ronde ${state.round}: ${NEWS[state.news].text}`);
  report.news = NEWS[state.news].text;
  return report;
}

export const yearOf = (state) => START_YEAR + (state.round - 1) * YEARS_PER_ROUND;
export const wageOf = (state, p) => Math.round(32 * difficultyOf(state).wage * p.skill * (1 - 0.02 * state.player.attrs.tutur));

export function candidates(state) {
  const free = state.people.filter((p) => !p.job);
  return Array.from({ length: Math.min(3, free.length) }, (_, i) => free[(state.round * 3 + i) % free.length]);
}

// ---------- Perintah pemain ----------
const ok = { ok: true };
const no = (reason) => ({ ok: false, reason });

export const COMMANDS = {
  walk(state, { node }) { walkTo(state.player, node); return ok; },
  build(state, { lot }) {
    if (state.buildings.some((b) => b.lot === lot)) return no('Lahan ini sudah terisi.');
    if (state.buildings.length >= MAX_BUILDINGS) return no(`Derajat Kawula hanya boleh memiliki ${MAX_BUILDINGS} usaha.`);
    const cost = costOf(state, LOTS[lot].kind, 1);
    if (state.money < cost) return no('Uang belum cukup.');
    state.money -= cost;
    state.ledger.bangunan += cost;
    const b = addBuilding(state, lot);
    log(state, `${levelOf(b).name} baru dibangun di ${LOTS[lot].name.toLowerCase()}.`, 'untung');
    return { ok: true, id: b.id };
  },
  upgrade(state, { id }) {
    const b = buildingById(state, id);
    if (b.level >= BUILDINGS[b.type].levels.length) return no('Sudah tingkat tertinggi untuk saat ini.');
    const cost = costOf(state, b.type, b.level + 1);
    if (state.money < cost) return no('Uang belum cukup.');
    state.money -= cost;
    state.ledger.bangunan += cost;
    b.level++;
    refreshRules(b);
    state.done.naik = true;
    log(state, `Usaha naik tingkat menjadi ${levelOf(b).name}.`, 'untung');
    return ok;
  },
  hire(state, { id, person }) {
    const b = buildingById(state, id), p = state.people.find((q) => q.id === person);
    if (!p || p.job) return no('Orang ini sudah bekerja.');
    if (workersOf(state, b).length >= levelOf(b).slots) return no('Tempat kerja sudah penuh.');
    p.job = b.id;
    log(state, `${p.name} mulai bekerja di ${levelOf(b).name.toLowerCase()}.`);
    return ok;
  },
  fire(state, { person }) {
    const p = state.people.find((q) => q.id === person);
    if (!p?.job) return no('Orang ini tidak bekerja untuk Anda.');
    const wage = wageOf(state, p);
    state.money -= wage;
    state.ledger.pesangon += wage;
    p.job = null;
    log(state, `${p.name} berhenti dengan pesangon ${wage} kepeng.`);
    return ok;
  },
  setLimit(state, { id, recipe, value }) {
    const b = buildingById(state, id);
    b.limit[recipe] = clamp(Math.round(Number(value)) || 0, 0, 99);
    return ok;
  },
  prioritise(state, { id, recipe }) {
    const { order } = buildingById(state, id), i = order.indexOf(recipe);
    if (i > 0) [order[i - 1], order[i]] = [order[i], order[i - 1]];
    return ok;
  },
  setRule(state, { id, good, key, value }) {
    const rule = buildingById(state, id).rules[good];
    if (!(key in rule)) return no('Aturan tidak dikenal.');
    rule[key] = typeof rule[key] === 'boolean' ? Boolean(value) : clamp(Math.round(Number(value)) || 0, 0, 99);
    return ok;
  },
  setPrice(state, { id, level }) {
    if (!(level in PRICE_LEVELS)) return no('Harga tidak dikenal.');
    buildingById(state, id).price = level;
    return ok;
  },
  setDifficulty(state, { level }) {
    if (!Object.hasOwn(DIFFICULTY, level)) return no('Tingkat kesulitan tidak dikenal.');
    if (state.difficulty !== level) {
      state.difficulty = level;
      log(state, `Tingkat kesulitan diubah menjadi ${DIFFICULTY[level].name}.`);
    }
    return ok;
  },
  sellNow(state, { id }) { buildingById(state, id).sellNow = true; return ok; },
};

export const command = (state, type, args = {}) => COMMANDS[type](state, args);
