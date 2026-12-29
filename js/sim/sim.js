// Inti simulasi: tanpa DOM dan tanpa three.js. State adalah JSON biasa.
import { CRAFT_TIERS, EVENTS, FIELDS, FOCUS, MAX_GUARDS, PORTS, SHADOW, SLOTS, TIERS, tierName } from '../data/careers.js';
import { DIFFICULTY, GOODS, MARKET_GOODS, NEWS, PRICE_LEVELS, RECIPES } from '../data/goods.js';
import { DUTIES, RESERVES, RIVALS, traitOf } from '../data/rivals.js';
import { EPITHET, FEMALE, MALE } from '../data/names.js';
import { HOUSES, LOTS, PLACES, PLAYER_HOUSE, findPath, pathLength } from './map.js';
import { buy, flow, price, sell } from './market.js';
import { isMoving, place, step, walkTo } from './move.js';
import { pick, random } from './rng.js';
import { RIVAL_COMMANDS, atWar, changeRelation, hiredThugs, newRivals, rivalOf, rivalWorth, rivalsTurn } from './rivals.js';
import { isMaster, newKnowledge, ratePerson, ratePlayer, reached } from './skill.js';

export const SAVE_VERSION = 5;
export const DAY_START = 300; // 05.00
export const DAY_END = 1380; // 23.00
export const WORK_START = 390; // 06.30
export const WORK_END = 1020; // 17.00
export const NIGHT_WORK = 1230; // 20.30, saat pekerjaan gelap diputuskan
export const START_YEAR = 1450;
export const START_AGE = 16;
export const PORTER_WAGE = 12;
export const LIVING = 12;
export const ATTRS = ['raga', 'cekatan', 'nalar', 'tutur', 'niaga'];
export const ATTR_POINTS = 12;
const FOLK_PER_TIER = 3; // warga per jenjang di setiap bidang
const MANAGERS = 2; // calon Pengelola per bidang
const TOP = TIERS.length;
const LEAD = 0.35; // tambahan hasil bila Pengelola hadir
const FULL_DAY = 590; // menit hadir yang dihitung sebagai satu hari penuh
const PASAR = PLACES.pasar.node;

const newLedger = () => ({ gaji: 0, sampingan: 0, warung: 0, pasar: 0, dagang: 0, pesanan: 0, gelap: 0, kawal: 0, loak: 0, bahan: 0, upah: 0, pesangon: 0, hidup: 0, pajak: 0, bangunan: 0, lain: 0 });
const newShadow = () => ({ rank: 0, trust: 0, wanted: 0, night: null, last: null, target: null });
const newToday = () => ({ minutes: 0, good: 0, bad: 0, progress: 0, turn: 0 });
const walker = (node, speed) => ({ node, path: [], leg: 0, dist: 0, speed });
const home = HOUSES[PLAYER_HOUSE].node;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const difficultyOf = (state) => DIFFICULTY[state.difficulty];
export { isMaster, ratePerson, ratePlayer, reached };
export { PLOTS, atTruce, poachable, rivalOf, rivalWorth } from './rivals.js';

export function newGame({ name = 'Tirta', wangsa = 'Segara', body = 0, colour = 0, attrs = {}, seed = 1, difficulty = 'sedang' } = {}) {
  const state = {
    version: SAVE_VERSION, rng: seed >>> 0, round: 1, minute: DAY_START, difficulty, money: DIFFICULTY[difficulty].money, fame: 10,
    news: 0, event: null, eventAt: 0, nextId: 1, over: false, shops: [], people: [], market: {}, orders: [], robbed: [], gang: 40, rivals: newRivals(), plotted: 0, log: [], history: [],
    ledger: newLedger(), done: {},
    player: {
      ...walker(home, 0), name, wangsa, body, colour, know: newKnowledge(), job: null, focus: 'belajar', evening: null, absent: 0, shadow: newShadow(),
      today: newToday(), attrs: Object.fromEntries(ATTRS.map((a) => [a, attrs[a] ?? 2])),
    },
  };
  state.player.speed = 2.5 + 0.15 * state.player.attrs.raga;
  for (const g of MARKET_GOODS) state.market[g] = GOODS[g].market;

  const fields = Object.keys(FIELDS);
  for (let i = 0; i < fields.length * CRAFT_TIERS * FOLK_PER_TIER; i++) addPerson(state, fields[i % fields.length], 1 + (Math.floor(i / fields.length) % CRAFT_TIERS), i);
  for (const field of fields) for (let i = 0; i < MANAGERS; i++) addPerson(state, field, TOP, state.people.length);
  for (const [lot, { owner }] of Object.entries(LOTS)) if (owner) openEmployer(state, lot);
  scheduleEvent(state);
  log(state, `${name} tiba di Bandar Tirtawangi dan menumpang di rumah kerabat.`);
  return state;
}

const HOMES = HOUSES.map((_, i) => i).filter((i) => i !== PLAYER_HOUSE);
function addPerson(state, field, tier, i) {
  const sex = i % 2, at = HOMES[(i * 7) % HOMES.length];
  state.people.push({
    ...walker(HOUSES[at].node, 2.4 + random(state) * 0.5), id: state.nextId++, body: sex,
    name: `${pick(state, sex ? FEMALE : MALE)} ${pick(state, EPITHET)}`, home: at,
    field, tier, exp: Math.round(25 + random(state) * 70),
    job: null, post: pick(state, ['pasar', 'pasar', 'dermaga', 'dermaga', 'balai']),
    shift: Math.floor(random(state) * 40), goal: 'rumah', ate: 0, wait: 0,
  });
}
function openEmployer(state, lot) {
  const { owner, field } = LOTS[lot], shop = addShop(state, lot, owner);
  for (let tier = 1; tier <= CRAFT_TIERS; tier++) state.people.find((q) => !q.job && q.field === field && q.tier === tier).job = { shop: shop.id, tier };
}

/** Meja Pengelola: tugas yang diserahkan, kas yang tidak boleh disentuh, dan pembukuan usaha. */
const newDesk = () => ({ duty: ['orang', 'niaga', 'kawal'], reserve: 0, net: 0, last: 0, trend: 0, did: [] });
function openField(s, field, lot) {
  for (let i = 0; i < CRAFT_TIERS * FOLK_PER_TIER; i++) addPerson(s, field, 1 + (i % CRAFT_TIERS), s.people.length);
  openEmployer(s, lot);
}
/** Versi 2 belum mengenal Saudagar, pesanan, dan pelayaran; versi 3 belum mengenal Pengawal dan Penyamun. */
export function upgradeSave(s) {
  for (const g of MARKET_GOODS) s.market[g] ??= GOODS[g].market;
  s.ledger = { ...newLedger(), ...s.ledger };
  s.player.know = { ...newKnowledge(), ...s.player.know };
  if (s.version === 2) {
    s.orders = [];
    for (const b of s.shops) Object.assign(b, { hoard: [], route: 'muara', ships: [] });
    openField(s, 'dagang', 'gudangRatna');
    s.version = 3;
  }
  if (s.version === 3) {
    s.gang = 40;
    s.robbed = [];
    s.player.shadow = newShadow();
    for (const b of s.shops) Object.assign(b, { guards: 0, trust: 40, since: s.round });
    openField(s, 'jaga', 'jagaSura');
    s.version = 4;
  }
  if (s.version === 4) {
    s.rivals = newRivals();
    s.plotted = 0;
    s.player.shadow.target = null;
    for (const b of s.shops) Object.assign(b, newDesk());
    for (const field of Object.keys(FIELDS)) for (let i = 0; i < MANAGERS; i++) addPerson(s, field, TOP, s.people.length);
    s.version = 5;
  }
  return s;
}

export function log(state, text, tone = '') {
  state.log.unshift({ round: state.round, minute: state.minute, text, tone });
  state.log.length = Math.min(state.log.length, 40);
}

// ---------- Usaha ----------
export const shopById = (state, id) => state.shops.find((b) => b.id === id);
export const shopName = (b) => (b.owner ? LOTS[b.lot].name : FIELDS[b.field].shops[b.level - 1]);
export const ownShops = (state) => state.shops.filter((b) => !b.owner);
export const employerOf = (state, field) => state.shops.find((b) => b.owner && b.field === field);
export const recipesOf = (field, tier) => Object.keys(RECIPES).filter((r) => RECIPES[r].field === field && (!tier || RECIPES[r].tier === tier));
export const goodsOf = (field) => [...new Set(recipesOf(field).flatMap((r) => [...Object.keys(RECIPES[r].in), ...Object.keys(RECIPES[r].out)]))];
export const madeBy = (field, good) => recipesOf(field).find((r) => RECIPES[r].out[good]);
export const stored = (b) => Object.values(b.stock).reduce((a, n) => a + n, 0);
export const capOf = (b) => 140 * b.level;
export const slotsOf = (b, tier) => (tier > CRAFT_TIERS ? 1 : SLOTS[b.level - 1][tier - 1]);
export const siteOf = (b, tier) => (tier === 1 && FIELDS[b.field].site ? PLACES[FIELDS[b.field].site].node : b.node);
export const crewOf = (state, b, tier) => state.people.filter((p) => p.job?.shop === b.id && (!tier || p.job.tier === tier));
export const managerOf = (state, b) => crewOf(state, b, TOP)[0] ?? null;
const playerJob = (state, b, tier) => state.player.job?.shop === b.id && (!tier || state.player.job.tier === tier);
export const staffed = (state, b, tier) => crewOf(state, b, tier).length + (playerJob(state, b, tier) ? 1 : 0);
export const shopCost = (state, field, level = 1) => Math.round(FIELDS[field].cost * (level === 1 ? 1 : 1.3) * (1 - 0.02 * state.player.attrs.niaga));
/** Batas stok barang jadi, supaya barang mahal tidak menumpuk. */
export const limitOf = (good) => (GOODS[good].meal ? (GOODS[good].meal === 'jamuan' ? 4 : 18) : GOODS[good].export || GOODS[good].inner ? 8 : clamp(Math.round(160 / GOODS[good].base), 3, 36));

function addShop(state, lot, owner = null) {
  const { field, node } = LOTS[lot];
  const b = {
    id: state.nextId++, field, lot, node, owner, level: 1, stock: {}, work: {}, off: recipesOf(field).filter((r) => RECIPES[r].extra), hold: [], price: 'wajar',
    hoard: [], route: 'muara', ships: [], guards: 0, trust: 40, since: state.round, ...newDesk(),
    served: 0, missed: 0, good: 0, bad: 0, swapped: false,
    porter: { ...walker(node, 2.8), trip: null },
  };
  state.shops.push(b);
  return b;
}

/** Uang yang boleh dipakai belanja: sisakan upah, tetapi jangan sampai produksi berhenti karena terlalu hemat. */
const reserveOf = (state, b) => crewOf(state, b).reduce((s, p) => s + wageOf(state, p), PORTER_WAGE + LIVING);
function budgetOf(state, b) {
  return Math.floor(Math.max(0, state.money - reserveOf(state, b), state.money * 0.3));
}

/** Kebutuhan bahan dari jenjang yang terisi: cukup untuk sekitar setengah hari kerja. */
function needs(state, b) {
  const list = {};
  for (const r of recipesOf(b.field)) {
    const { tier, in: inputs, labour } = RECIPES[r];
    if (b.off.includes(r) || !staffed(state, b, tier)) continue;
    for (const [g, n] of Object.entries(inputs)) list[g] = Math.max(list[g] ?? 0, n * clamp(Math.ceil((260 * slotsOf(b, tier)) / labour / recipesOf(b.field, tier).length) + 1, 2, 8));
  }
  return list;
}
export const needOf = (state, b, good) => needs(state, b)[good] ?? 0;

const working = (state) => state.minute >= WORK_START && state.minute < WORK_END;
export const playerAt = (state, node) => !isMoving(state.player) && state.player.node === node;
export function playerWorking(state) {
  const { job } = state.player;
  return Boolean(job) && working(state) && playerAt(state, siteOf(shopById(state, job.shop), job.tier));
}
const present = (state, p) => !isMoving(p) && p.goal === 'kerja' && working(state);
export const isOpen = (state, b) => state.people.some((p) => p.job?.shop === b.id && p.job.tier > 1 && present(state, p))
  || (playerJob(state, b) && state.player.job.tier > 1 && playerWorking(state));

/** Kecepatan dan cacat pemain setelah bakat dan cara kerja. */
export function playerRate(state, field, tier) {
  const { attrs, focus } = state.player, base = ratePlayer(state.player, field, tier), f = FOCUS[focus];
  const gift = tier === 1 ? attrs.raga : attrs.cekatan;
  return { out: base.out * f.out * (0.92 + 0.04 * gift), defect: Math.min(0.9, base.defect * f.defect * (1.1 - 0.04 * attrs.cekatan)), gap: base.gap };
}

function learn(state, field, tier) {
  const { know, attrs, focus } = state.player, gap = tier - reached(know[field]);
  const others = Object.keys(FIELDS).filter((f) => f !== field && isMaster(know[f])).length;
  // Memaksakan jenjang tinggi hanya memberi sedikit pelajaran untuk jenjang yang seharusnya.
  const at = gap > 0 ? reached(know[field]) : tier;
  const before = know[field][at - 1];
  if (before >= 100) return;
  const gain = (100 / (TIERS[at - 1].rounds * FULL_DAY)) * (0.9 + 0.05 * attrs.nalar) * (1 + 0.25 * others) * FOCUS[focus].learn * (gap > 0 ? 0.35 : 1);
  know[field][at - 1] = Math.min(100, before + gain);
  if (know[field][at - 1] >= 100) {
    state.done.penuh = (state.done.penuh ?? 0) + 1;
    log(state, at < TIERS.length ? `Keahlian ${tierName(field, at)} ${FIELDS[field].name} penuh. Anda pantas menjadi ${tierName(field, at + 1)}.` : `Anda menguasai seluk-beluk mengelola usaha ${FIELDS[field].name}.`, 'untung');
  }
}

/** Kerja pada usaha orang lain: hasilnya milik majikan, pemain mendapat upah dan keahlian. */
function workForEmployer(state, b, tier) {
  const { today } = state.player, r = playerRate(state, b.field, tier);
  today.minutes++;
  if (tier <= CRAFT_TIERS) {
    const recipe = RECIPES[recipesOf(b.field, tier)[today.turn % recipesOf(b.field, tier).length]];
    today.progress += r.out;
    if (today.progress >= recipe.labour) {
      today.progress -= recipe.labour;
      today.turn++;
      for (let i = 0; i < (Object.values(recipe.out)[0] ?? 1); i++) { if (random(state) < r.defect) today.bad++; else today.good++; }
    }
  } else {
    const crew = crewOf(state, b);
    today.progress += (crew.reduce((s, p) => s + ratePerson(p, b.field, p.job.tier).out, 0) / CRAFT_TIERS) * (0.7 + 0.3 * r.out);
  }
  learn(state, b.field, tier);
}
/** Upah hari ini: kehadiran, lalu mutu kerja. Dipakai laporan dan panel. */
export function salary(state) {
  const { job, today } = state.player;
  if (!job || !shopById(state, job.shop).owner) return 0;
  const attend = Math.min(1, today.minutes / FULL_DAY), total = today.good + today.bad;
  const quality = job.tier > CRAFT_TIERS ? today.progress / Math.max(1, today.minutes) : total ? today.good / total : 1;
  return Math.round(TIERS[job.tier - 1].wage * difficultyOf(state).pay * (1 + 0.02 * state.player.attrs.tutur) * attend * (0.6 + 0.4 * Math.min(1, quality)));
}

function produce(state, b) {
  if (!working(state)) return;
  let lead = 1; // Pengelola yang hadir membuat semua orang lebih cepat
  for (const p of crewOf(state, b, TOP)) {
    if (!present(state, p) || p.node !== b.node) continue;
    lead += LEAD * ratePerson(p, b.field, TOP).out;
    if (p.tier === TOP) p.exp = Math.min(100, p.exp + 100 / (TIERS[TOP - 1].rounds * 1.6 * FULL_DAY));
  }
  if (playerJob(state, b, TOP) && playerWorking(state)) {
    lead += LEAD * playerRate(state, b.field, TOP).out;
    learn(state, b.field, TOP);
    state.player.today.minutes++;
  }
  for (let tier = 1; tier <= CRAFT_TIERS; tier++) {
    let out = 0, defect = 0;
    const join = (r) => { out += r.out; defect += r.defect * r.out; };
    const site = siteOf(b, tier);
    for (const p of crewOf(state, b, tier)) {
      if (!present(state, p) || p.node !== site) continue;
      join(ratePerson(p, b.field, tier));
      if (p.field !== b.field) { p.field = b.field; p.tier = 1; p.exp = 0; }
      if (tier >= p.tier) p.exp = Math.min(100, p.exp + 100 / (TIERS[tier - 1].rounds * 1.6 * FULL_DAY));
    }
    if (playerJob(state, b, tier) && playerWorking(state)) {
      join(playerRate(state, b.field, tier));
      learn(state, b.field, tier);
      state.player.today.minutes++;
    }
    if (out) advance(state, b, tier, out * lead * (1 + 0.1 * (b.level - 1)), defect / out);
  }
}

function advance(state, b, tier, labour, defect) {
  let left = labour;
  while (left > 0) {
    let work = b.work[tier];
    if (!work) {
      const recipe = nextRecipe(state, b, tier);
      if (!recipe) return;
      for (const [g, n] of Object.entries(RECIPES[recipe].in)) b.stock[g] -= n;
      state.money -= RECIPES[recipe].cost;
      state.ledger.bahan += RECIPES[recipe].cost;
      b.net -= RECIPES[recipe].cost;
      work = b.work[tier] = { recipe, done: 0 };
    }
    const recipe = RECIPES[work.recipe], used = Math.min(left, recipe.labour - work.done);
    work.done += used;
    left -= used;
    if (work.done < recipe.labour - 1e-6) return;
    for (const [g, n] of Object.entries(recipe.out)) {
      for (let i = 0; i < n; i++) {
        if (random(state) < defect) {
          b.bad++;
          state.ledger.loak += GOODS[g].base * 0.2;
          b.net += GOODS[g].base * 0.2;
        } else { b.good++; keep(state, b, g); }
      }
    }
    if (recipe.coin) {
      const failed = random(state) < defect, guard = b.field === 'jaga';
      // Klien membayar Rumah Jaga menurut kepercayaan; hadiah penyergapan mengikuti kekuatan gerombolan.
      const rate = guard ? (0.62 + b.trust / 250) * (recipe.raid ? 0.7 + state.gang / 160 : 1) : 1;
      const paid = Math.round(recipe.coin * rate * (failed ? 0.4 : 1));
      if (guard) b.trust = clamp(b.trust + (failed ? -2.5 : 0.25), 0, 100);
      if (recipe.raid && !failed) state.gang = clamp(state.gang - 1.5, 0, 100);
      if (failed) b.bad++; else b.good++;
      state.money += paid;
      state.ledger.dagang += paid;
      b.net += paid;
    }
    b.work[tier] = null;
  }
}

// ---------- Pesanan borongan ----------
export const orderOf = (state, b) => state.orders.find((o) => o.shop === b.id);
/** Barang jadi masuk ke pesanan yang sedang dikerjakan, sisanya ke gudang. */
function keep(state, b, good) {
  const o = orderOf(state, b);
  if (!o?.taken || o.good !== good) { b.stock[good] = (b.stock[good] ?? 0) + 1; return; }
  if (++o.done < o.qty) return;
  state.orders.splice(state.orders.indexOf(o), 1);
  state.money += o.pay;
  state.ledger.pesanan += o.pay;
  b.net += o.pay;
  state.fame = clamp(state.fame + 1.5, 0, 100);
  log(state, `Pesanan ${o.qty} ${GOODS[o.good].name.toLowerCase()} selesai. +${o.pay} kepeng.`, 'untung');
}
function newOrders(state) {
  for (const b of ownShops(state)) {
    if (orderOf(state, b) || random(state) > 0.45) continue;
    const list = recipesOf(b.field).filter((r) => {
      const { tier, out } = RECIPES[r], [g] = Object.keys(out);
      return g && tier > 1 && !GOODS[g].export && !GOODS[g].inner && !b.off.includes(r) && staffed(state, b, tier);
    });
    if (!list.length) continue;
    const [good] = Object.keys(RECIPES[pick(state, list)].out), { base } = GOODS[good];
    const qty = clamp(Math.round((120 + random(state) * 140) / base), 1, 14);
    state.orders.push({ shop: b.id, good, qty, done: 0, pay: Math.round(qty * base * 1.4), due: state.round + 1, taken: false });
  }
}
/** Tawaran yang tidak diambil hilang; pesanan yang terlambat hanya dibayar harga biasa untuk barang yang sudah jadi. */
function closeOrders(state, notes) {
  state.orders = state.orders.filter((o) => {
    if (!o.taken) return false;
    if (state.round < o.due) return true;
    const paid = Math.round(o.done * GOODS[o.good].base * 0.8);
    state.money += paid;
    state.ledger.pesanan += paid;
    shopById(state, o.shop).net += paid;
    state.fame = clamp(state.fame - 3, 0, 100);
    notes.push(`Pesanan ${GOODS[o.good].name.toLowerCase()} terlambat: ${o.done} dari ${o.qty} selesai.`);
    return false;
  });
}

// ---------- Pelayaran ----------
/** Kapal yang tiba dibayar, lalu peti yang siap berangkat malam ini. */
function sail(state, b, notes) {
  b.ships = b.ships.filter((s) => {
    const port = PORTS[s.port];
    if (state.round < s.due) return true;
    if (!s.late && random(state) < s.risk) {
      s.late = true;
      s.due++;
      notes.push(`Kapal dari ${port.name} tertahan angin dan terlambat satu ronde.`);
      return true;
    }
    const hurt = random(state) < port.loss, paid = Math.round(s.value * (hurt ? 0.4 : 1));
    if (hurt) notes.push(`Badai merusak sebagian muatan ke ${port.name}.`);
    state.money += paid;
    state.ledger.dagang += paid;
    b.net += paid;
    log(state, `Kapal kembali dari ${port.name}. +${paid} kepeng.`, 'untung');
    return false;
  });
  const crates = Object.keys(b.stock).filter((g) => GOODS[g].export && b.stock[g] > 0);
  let route = b.route, port = PORTS[route];
  // Pelayaran jauh menahan modal. Kalau kas tidak cukup untuk upah selama itu, Nakhoda memilih rute terdekat.
  if (port?.rounds > 1 && state.money < reserveOf(state, b) * 1.4 * port.rounds) { route = 'muara'; port = PORTS.muara; }
  if (!port || !crates.length || !staffed(state, b, CRAFT_TIERS)) return;
  const cargo = Object.fromEntries(crates.map((g) => [g, b.stock[g]]));
  maybeRob(state, b, cargo, { times: 2.5, share: 0.5, what: 'Peti' });
  for (const g of crates) b.stock[g] = cargo[g];
  const count = crates.reduce((n, g) => n + b.stock[g], 0);
  const value = Math.round(crates.reduce((v, g) => v + b.stock[g] * GOODS[g].base, 0) * port.price * (1 + 0.01 * state.player.attrs.niaga));
  for (const g of crates) b.stock[g] = 0;
  const advance = Math.round(value * 0.4); // uang muka dari pembeli peti
  state.money += advance;
  state.ledger.dagang += advance;
  b.net += advance;
  b.ships.push({ port: route, count, value: value - advance, due: state.round + port.rounds, late: false, risk: !port.wind || port.wind === seasonOf(state) ? port.delay : port.against });
  log(state, `${count} peti berlayar ke ${port.name}. Uang muka +${advance} kepeng.`);
}

/** Resep yang stok hasilnya paling tipis dibanding batasnya. */
function nextRecipe(state, b, tier) {
  let best = null, low = 1;
  for (const r of recipesOf(b.field, tier)) {
    if (b.off.includes(r)) continue;
    const { in: inputs, out, cost } = RECIPES[r], [good, n] = Object.entries(out)[0] ?? [null, 0], o = orderOf(state, b);
    // Pesanan didahulukan; pekerjaan yang langsung menghasilkan uang dipilih bergantian.
    const fill = !good ? random(state) * 0.9 : o?.taken && o.good === good ? -1 : (b.stock[good] ?? 0) / Math.max(limitOf(good), needOf(state, b, good));
    if (cost && cost > budgetOf(state, b)) continue;
    if (fill >= low || stored(b) + n > capOf(b)) continue;
    if (Object.entries(inputs).some(([g, k]) => (b.stock[g] ?? 0) < k)) continue;
    best = r;
    low = fill;
  }
  return best;
}

// ---------- Perampokan dan pengawal ----------
const SAFETY = [0, 0.45, 0.7, 0.84, 0.92]; // perlindungan menurut jumlah pengawal
/** Peluang satu kiriman bernilai penuh dirampok. Dua ronde pertama sebuah usaha aman. */
export function dangerOf(state, b) {
  const { rank } = state.player.shadow;
  if (state.round - b.since < 2 || rank === SHADOW.length) return 0;
  return 0.024 * difficultyOf(state).crime * (0.4 + state.gang / 66) * (1 - SAFETY[b.guards]) * (rank ? 0.6 : 1) * (hiredThugs(state) ? 1.7 : 1);
}
/** Rumah Jaga sendiri memberi pengawal lebih murah. */
export function guardFee(state) {
  const own = ownShops(state).some((b) => b.field === 'jaga' && staffed(state, b, 3));
  return Math.round(15 * difficultyOf(state).wage * (own ? 0.5 : 1));
}
const worthOf = (load) => Object.entries(load).reduce((v, [g, n]) => v + n * GOODS[g].base, 0);
/** Mengurangi `load` bila kiriman dirampok. */
function maybeRob(state, b, load, { share = 0.6, times = 1, what = 'Kiriman' } = {}) {
  const value = worthOf(load), chance = dangerOf(state, b) * times * Math.min(1, value / 120);
  if (value < 30 || !chance || random(state) >= chance) return;
  let lost = 0;
  for (const g of Object.keys(load)) {
    const n = Math.ceil(load[g] * share);
    load[g] -= n;
    lost += n * GOODS[g].base;
  }
  state.robbed.push(`${what} ${shopName(b)} dirampok. Barang senilai ${lost} kepeng hilang.`);
  log(state, state.robbed.at(-1));
}

// ---------- Penyamun ----------
export const shadowRank = (state) => SHADOW[state.player.shadow.rank - 1] ?? null;
const nightNode = (task) => (PLACES[task.at] ?? LOTS[task.at]).node;
export function nightChance(state) {
  const { shadow, attrs, job } = state.player, task = shadowRank(state);
  const spy = job && shopById(state, job.shop).field === 'jaga' ? 0.08 : 0; // orang dalam
  return clamp(task.chance + 0.0015 * shadow.trust + 0.015 * (attrs.cekatan + attrs.raga - 4) - 0.0025 * shadow.wanted + spy, 0.1, 0.95);
}
function caught(state) {
  const { player } = state, { shadow } = player, { fine } = shadowRank(state);
  state.money -= fine;
  state.ledger.gelap -= fine;
  state.fame = clamp(state.fame - 5, 0, 100);
  shadow.trust = Math.max(0, shadow.trust - 15);
  shadow.wanted *= 0.4;
  if (shadow.target) changeRelation(state, shadow.target, -20);
  let text = `Anda tertangkap dan didenda ${fine} kepeng.`;
  const b = player.job && shopById(state, player.job.shop);
  if (b?.owner && (b.field === 'jaga' || random(state) < 0.4)) {
    settle(state);
    player.job = null;
    text += ` ${b.owner} memecat Anda.`;
  }
  return { good: false, text };
}
function nightWork(state) {
  const { shadow } = state.player, task = shadowRank(state);
  if (shadow.night === 'sembunyi') {
    shadow.wanted = Math.max(0, shadow.wanted - 25);
    shadow.last = { good: true, text: 'Anda bersembunyi semalaman. Penjaga mulai melupakan wajah Anda.' };
  } else if (random(state) < nightChance(state)) {
    const top = shadow.rank === SHADOW.length, [lo, hi] = task.pay;
    const pay = Math.round(lo + random(state) * (hi - lo) + (top ? state.gang * 2 : 0));
    state.money += pay;
    state.ledger.gelap += pay;
    shadow.wanted = clamp(shadow.wanted + task.heat * (0.6 + 0.8 * random(state)), 0, 100);
    shadow.last = { good: true, text: `${task.job}: berhasil. Bagian Anda ${pay} kepeng.` };
    if (shadow.target && shadow.rank >= 3) {
      state.rivals[shadow.target].money -= pay * 2;
      changeRelation(state, shadow.target, -4);
      shadow.last.text += ` ${RIVALS[shadow.target].name} merugi ${pay * 2} kepeng.`;
    }
    if (!top) {
      shadow.trust += 100 / (1.5 + 0.5 * shadow.rank);
      if (shadow.trust >= 99.9) {
        shadow.rank++;
        shadow.trust = 0;
        shadow.last.text += ` Gerombolan mengangkat Anda menjadi ${shadowRank(state).name}.`;
      }
    }
  } else {
    shadow.wanted = clamp(shadow.wanted + task.heat * 1.5, 0, 100);
    if (random(state) < 0.28 + shadow.wanted / 250) shadow.last = caught(state);
    else shadow.last = { good: false, text: `${task.job}: gagal, tetapi Anda lolos.` };
  }
  log(state, shadow.last.text, shadow.last.good ? 'untung' : '');
}

// ---------- Kuli angkut ----------
/** Timbunan: dibeli saat harga di bawah 90% harga biasa, dilepas saat di atas 110%. */
export const hoardLimit = (b, good) => clamp(Math.round(600 / GOODS[good].base), 6, 50) * b.level;
const ratio = (state, good) => price(state, good) / GOODS[good].base;
function planTrip(state, b) {
  const need = needs(state, b), carry = 18 + 10 * (b.level - 1) + state.player.attrs.raga, load = {}, wants = {};
  const trader = b.field === 'dagang';
  let space = carry;
  const sellable = [...new Set([...goodsOf(b.field), ...Object.keys(b.stock)])]
    .filter((g) => MARKET_GOODS.includes(g) && !b.hold.includes(g) && (!b.hoard.includes(g) || ratio(state, g) >= 1.1))
    .map((g) => [g, (b.stock[g] ?? 0) - Math.ceil(need[g] ?? 0)]).filter(([, n]) => n > 0).sort((x, y) => GOODS[y[0]].base - GOODS[x[0]].base);
  for (const [g, n] of sellable) { const k = Math.min(n, space); if (k > 0) { load[g] = k; space -= k; } }
  let room = Math.min(carry, capOf(b) - stored(b));
  for (const [g, n] of Object.entries(need)) {
    if (!MARKET_GOODS.includes(g)) continue; // bukti hanya bisa dicari sendiri
    const maker = madeBy(b.field, g), have = b.stock[g] ?? 0;
    if (maker && !b.off.includes(maker) && staffed(state, b, RECIPES[maker].tier) && ((trader && RECIPES[maker].tier > 1) || have > n * 0.3)) continue; // sebagian besar dibuat sendiri
    if (have > n * 0.6 || room <= 0 || (trader && ratio(state, g) > 1.2)) continue; // saudagar tidak membeli kemahalan
    wants[g] = Math.min(Math.ceil(n - have), room);
    room -= wants[g];
  }
  if (state.money > reserveOf(state, b) * 2.5) for (const g of b.hoard) {
    const n = Math.min(hoardLimit(b, g) - (b.stock[g] ?? 0), room);
    if (n < 3 || wants[g] || ratio(state, g) > 0.9) continue;
    wants[g] = n;
    room -= n;
  }
  const value = Object.entries(load).reduce((s, [g, n]) => s + n * GOODS[g].base, 0);
  if (!Object.keys(wants).length && value < 45) return null;
  // Bahan dari usaha sendiri di bidang lain didahulukan.
  for (const other of ownShops(state)) {
    if (other !== b && Object.keys(wants).some((g) => (other.stock[g] ?? 0) - needOf(state, other, g) >= 3)) return { kind: 'ambil', from: other.id, wants, load: {}, back: false };
  }
  for (const [g, n] of Object.entries(load)) b.stock[g] -= n;
  return { kind: 'pasar', wants, load, back: false };
}

function porterArrives(state, b) {
  const { porter } = b, { trip } = porter;
  if (trip.back) {
    if (trip.kind === 'pasar') maybeRob(state, b, trip.load);
    for (const [g, n] of Object.entries(trip.load)) b.stock[g] = (b.stock[g] ?? 0) + n;
    porter.trip = null;
    return;
  }
  if (trip.kind === 'pasar') {
    let income = 0;
    maybeRob(state, b, trip.load);
    const sold = {}, left = {};
    for (const [g, n] of Object.entries(trip.load)) {
      const before = state.market[g];
      income += sell(state, g, n, b.hoard.includes(g) ? GOODS[g].base * 1.04 : 0);
      sold[g] = Math.round(state.market[g] - before);
      if (n > sold[g]) left[g] = n - sold[g];
    }
    if (income) {
      const list = Object.entries(sold).filter(([, n]) => n).map(([g, n]) => `${n} ${GOODS[g].name.toLowerCase()}`).join(', ');
      state.money += income;
      state.ledger.pasar += income;
      b.net += income;
      log(state, `Terjual di pasar: ${list}. +${income} kepeng.`, 'untung');
    }
    trip.load = left;
    const budget = budgetOf(state, b);
    let spent = 0;
    for (const [g, n] of Object.entries(trip.wants)) {
      const thrifty = b.hoard.includes(g) && (b.stock[g] ?? 0) >= needOf(state, b, g) * 0.6;
      const { got, cost } = buy(state, g, n, budget - spent, thrifty ? GOODS[g].base * 0.98 : b.field === 'dagang' ? GOODS[g].base * 1.3 : 0);
      if (!got) continue;
      state.money -= cost;
      state.ledger.bahan += cost;
      b.net -= cost;
      spent += cost;
      trip.load[g] = (trip.load[g] ?? 0) + got;
    }
  } else {
    const from = shopById(state, trip.from);
    for (const [g, n] of Object.entries(trip.wants)) {
      const got = Math.min(n, Math.floor((from.stock[g] ?? 0) - needOf(state, from, g)));
      if (got > 0) { from.stock[g] -= got; trip.load[g] = got; }
    }
  }
  trip.back = true;
  walkTo(porter, b.node);
}

function movePorter(state, b) {
  const { porter } = b;
  if (porter.trip) { if (step(porter)) porterArrives(state, b); return; }
  if (state.minute % 10 || state.minute < 330 || state.minute > 1110) return;
  porter.trip = planTrip(state, b);
  if (porter.trip) walkTo(porter, porter.trip.kind === 'pasar' ? PASAR : shopById(state, porter.trip.from).node);
}

// ---------- Warga ----------
const MEALS = [400, 690, 930]; // semuanya sebelum pekerja warung pulang
export const menuOf = (b) => Object.keys(GOODS).filter((g) => GOODS[g].meal && (b.stock[g] ?? 0) > 0);
const RIVAL = LOTS.warungSari.node;

function chooseMeal(state, p) {
  const news = NEWS[state.news], options = [{ goal: 'rumah', u: 1 }];
  const add = (goal, node, u) => options.push({ goal, node, u: u - pathLength(findPath(p.node, node)) / 70 + (news.appetite ?? 0) });
  add('rival', RIVAL, 1.1 + difficultyOf(state).rival + (atWar(state, 'kuliner') ? 0.5 : 0));
  for (const b of ownShops(state)) {
    const variety = b.field === 'kuliner' && isOpen(state, b) ? menuOf(b).length : 0; // menu beragam menarik lebih banyak tamu
    if (!variety) continue;
    const host = playerJob(state, b) ? 0.1 + 0.05 * state.player.attrs.tutur : 0;
    add(`warung:${b.id}`, b.node, 1.3 + 0.2 * variety + 0.015 * state.fame + 0.35 * (b.level - 1) + host - (PRICE_LEVELS[b.price] - 1) * 3);
  }
  const weights = options.map((o) => Math.exp(o.u * 1.6));
  let roll = random(state) * weights.reduce((a, w) => a + w, 0);
  return options.find((_, i) => (roll -= weights[i]) <= 0) ?? options[0];
}

function serve(state, b) {
  const menu = menuOf(b), kind = (m) => menu.filter((g) => GOODS[g].meal === m), bill = [];
  if (kind('jamuan').length && random(state) < 0.18) bill.push('tumpeng');
  else if (kind('makan').length) bill.push(pick(state, kind('makan')));
  if (kind('minum').length && (random(state) < 0.7 || !bill.length)) bill.push(pick(state, kind('minum')));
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
    b.net += paid;
  }
  b.served++;
  state.fame = clamp(state.fame + (b.price === 'murah' ? 0.06 : b.price === 'wajar' ? 0.03 : 0), 0, 100);
}

function setGoal(p, goal, node) {
  p.goal = goal;
  walkTo(p, node);
}

function movePerson(state, p) {
  if (isMoving(p)) {
    if (!step(p)) return;
    if (p.goal.startsWith('warung:')) {
      const b = shopById(state, Number(p.goal.slice(7)));
      if (b) serve(state, b);
      p.wait = 25;
    } else if (p.goal === 'rival') p.wait = 25;
    return;
  }
  if (p.wait > 0) { p.wait--; return; }
  const t = state.minute - p.shift, onDuty = p.job && state.minute >= WORK_START - 45 && state.minute < WORK_END;
  if (p.ate < MEALS.length && t >= MEALS[p.ate]) {
    p.ate++;
    if (!onDuty) { // pekerja makan di tempat kerja
      const meal = chooseMeal(state, p);
      if (meal.node) { setGoal(p, meal.goal, meal.node); return; }
    }
  }
  if (onDuty) {
    const node = siteOf(shopById(state, p.job.shop), p.job.tier);
    if (p.goal !== 'kerja' || p.node !== node) setGoal(p, 'kerja', node);
  } else if (!p.job && t >= 420 && t < 1000) {
    if (p.goal !== 'tempat') setGoal(p, 'tempat', PLACES[p.post].node);
  } else if (p.goal !== 'rumah') setGoal(p, 'rumah', HOUSES[p.home].node);
}

/** Tidak terlihat saat berada di dalam rumah. */
export const isIndoors = (p) => p.goal === 'rumah' && !isMoving(p) && p.node === HOUSES[p.home].node;

// ---------- Pemain ----------
function movePlayer(state) {
  const { player } = state;
  step(player);
  if (player.job && state.minute === WORK_START - 40) walkTo(player, siteOf(shopById(state, player.job.shop), player.job.tier));
  if (state.minute === (player.job ? WORK_END : WORK_START - 40) && player.evening) walkTo(player, player.evening);
  if (playerWorking(state)) {
    const b = shopById(state, player.job.shop);
    if (b.owner) workForEmployer(state, b, player.job.tier);
    return;
  }
  const { shadow } = player;
  if (shadow.rank && shadow.night) {
    const node = shadow.night === 'sembunyi' ? PLACES.rawa.node : nightNode(shadowRank(state));
    if (state.minute === WORK_END) walkTo(player, node);
    if (state.minute === NIGHT_WORK && playerAt(state, node)) nightWork(state);
  }
  if (state.minute >= 1320 || state.minute < 360) return;
  if (playerAt(state, PASAR) && state.minute < 1200) state.fame = clamp(state.fame + 0.005 * player.attrs.tutur, 0, 100);
  // Memikul muatan kapal: penghasilan kecil yang selalu ada.
  if (playerAt(state, PLACES.dermaga.node)) state.ledger.sampingan += (1.2 + 0.15 * player.attrs.raga) / 60;
}

function scheduleEvent(state) {
  state.eventAt = random(state) < 0.5 ? 480 + Math.floor(random(state) * 420) : 0;
}

// ---------- Waktu ----------
/** Maju satu menit game. Mengembalikan laporan bila ronde berakhir. */
export function tick(state) {
  if (state.over || state.event !== null) return null;
  state.minute++;
  movePlayer(state);
  for (const p of state.people) movePerson(state, p);
  for (const b of state.shops) if (!b.owner) { produce(state, b); movePorter(state, b); }
  if (state.minute % 60 === 0) flow(state);
  if (state.minute === state.eventAt && playerWorking(state)) {
    const { field } = shopById(state, state.player.job.shop);
    state.event = pick(state, EVENTS.map((_, i) => i).filter((i) => !EVENTS[i].field || EVENTS[i].field === field));
  }
  return state.minute >= DAY_END ? endRound(state) : null;
}

export function netWorth(state) {
  let total = state.money;
  for (const b of ownShops(state)) {
    total += FIELDS[b.field].cost * (b.level === 1 ? 1 : 2.3) + b.ships.reduce((v, s) => v + s.value, 0);
    for (const [g, n] of Object.entries(b.stock)) total += GOODS[g].base * n;
  }
  return Math.round(total);
}

function endRound(state) {
  const { player, ledger: l } = state, own = ownShops(state), rules = difficultyOf(state);
  const notes = [], spoiled = {}, quit = [];
  for (const b of own) {
    const { porter } = b;
    while (porter.trip) {
      place(porter, porter.path.at(-1) ?? porter.node);
      porterArrives(state, b);
    }
    place(porter, b.node);
    sail(state, b, notes);
    maybeRob(state, b, b.stock, { times: 1.2, share: 0.2, what: 'Gudang' });
    l.kawal += b.guards * guardFee(state);
    b.net -= b.guards * guardFee(state) + PORTER_WAGE + crewOf(state, b).reduce((s, p) => s + wageOf(state, p), 0);
  }
  notes.push(...state.robbed);
  state.robbed = [];
  closeOrders(state, notes);
  l.gaji = salary(state);
  l.sampingan = Math.round(l.sampingan);
  l.loak = Math.round(l.loak);
  l.hidup = LIVING;
  l.upah = own.reduce((sum, b) => sum + PORTER_WAGE + crewOf(state, b).reduce((s, p) => s + wageOf(state, p), 0), 0);
  const business = l.warung + l.pasar + l.dagang + l.pesanan + l.loak - l.bahan - l.upah - l.pesangon - l.kawal;
  l.pajak = Math.round(Math.max(0, business) * rules.tax) + own.reduce((s, b) => s + 4 * b.level, 0);
  state.money += l.gaji + l.sampingan + l.loak - l.kawal - l.hidup - l.upah - l.pajak;
  const profit = l.gaji + l.sampingan + business - l.hidup - l.pajak + l.lain + l.gelap;

  for (const b of own) {
    for (const g of Object.keys(b.stock)) {
      const lost = Math.ceil(b.stock[g] * (GOODS[g].spoil ?? 0));
      if (lost) { b.stock[g] -= lost; spoiled[g] = (spoiled[g] ?? 0) + lost; }
    }
  }
  if (state.money < rules.quit) {
    for (const p of state.people) if (p.job && !shopById(state, p.job.shop).owner && random(state) < (traitOf(p).loyal ? 0.15 : 0.5)) { p.job = null; quit.push(p.name); }
  }
  const employed = player.job && shopById(state, player.job.shop).owner;
  if (employed) {
    player.absent = player.today.minutes < FULL_DAY * 0.3 ? player.absent + 1 : 0;
    if (player.absent >= 2) {
      notes.push(`${employed} memberhentikan Anda karena terlalu sering mangkir.`);
      player.job = null;
      player.absent = 0;
      state.fame = clamp(state.fame - 3, 0, 100);
    }
  }
  const { shadow } = player, night = shadow.last;
  shadow.last = null;
  shadow.wanted = Math.max(0, shadow.wanted - 6);
  // Gerombolan pulih perlahan, lebih cepat bila pemain memimpinnya.
  state.gang = clamp(state.gang + ((shadow.rank === SHADOW.length ? 80 : 60) - state.gang) * 0.12, 0, 100);
  if (own.length && business - l.pajak > 0) state.done.untung = true;
  const served = player.job && shopById(state, player.job.shop);
  if (served?.owner && state.rivals[rivalOf(served.field)].relation < 40) changeRelation(state, rivalOf(served.field), 2);
  const sum = (k) => own.reduce((s, b) => s + b[k], 0);
  const report = {
    round: state.round, ledger: { ...l }, profit, spoiled, quit, notes, night, served: sum('served'), missed: sum('missed'),
    good: sum('good') + (employed ? player.today.good : 0), bad: sum('bad') + (employed ? player.today.bad : 0),
    money: state.money, worth: netWorth(state),
  };
  if (own.length && Object.keys(RIVALS).some((id) => rivalWorth(state, id) < report.worth)) state.done.saingan = true;
  state.history.push({ round: report.round, profit, money: state.money, worth: report.worth });
  if (state.history.length > 60) state.history.shift();
  if (state.money < rules.debt) { state.over = true; report.over = true; return report; }

  // Pagi berikutnya.
  state.round++;
  state.minute = DAY_START;
  player.today = newToday();
  place(player, home);
  for (const p of state.people) { place(p, HOUSES[p.home].node); p.goal = 'rumah'; p.ate = 0; p.wait = 0; }
  for (const b of state.shops) { b.served = 0; b.missed = 0; b.good = 0; b.bad = 0; b.swapped = false; b.last = Math.round(b.net); b.trend = b.trend * 0.7 + b.last * 0.3; b.net = 0; }
  state.ledger = newLedger();
  state.fame = clamp(state.fame + (10 - state.fame) * 0.03, 0, 100);
  flow(state, 6);
  state.news = random(state) < 0.35 ? 0 : 1 + Math.floor(random(state) * (NEWS.length - 1));
  scheduleEvent(state);
  newOrders(state);
  report.rivals = rivalsTurn(state);
  report.desk = ownShops(state).map((b) => manage(state, b)).filter(Boolean);
  log(state, `Ronde ${state.round}: ${NEWS[state.news].text}`);
  report.news = NEWS[state.news].text;
  return report;
}

export const bribeCost = (state) => 20 + Math.round(state.player.shadow.wanted * 1.2);
export const ageOf = (state) => START_AGE + Math.floor((state.round - 1) / 2);
export const yearOf = (state) => START_YEAR + Math.floor((state.round - 1) / 2);
export const seasonOf = (state) => (state.round % 2 ? 'musim hujan' : 'musim kemarau');
export const wageFor = (state, tier, exp) => Math.round(TIERS[tier - 1].wage * (0.75 + 0.004 * exp) * difficultyOf(state).wage * (1 - 0.02 * state.player.attrs.tutur));
export const wageOf = (state, p, tier = p.job?.tier ?? p.tier) => Math.round(wageFor(state, tier, p.exp) * traitOf(p).wage);

/** Pelamar untuk satu jenjang: sebidang, dari yang paling cocok. Berganti sedikit setiap ronde. */
export function applicants(state, b, tier) {
  const fit = (p) => (p.tier === tier ? 0 : p.tier < tier ? 40 * (tier - p.tier) : 25 * (p.tier - tier)) + ((p.id * 31 + state.round * 17) % 23);
  return state.people.filter((p) => !p.job && p.field === b.field).sort((x, y) => fit(x) - fit(y)).slice(0, 3);
}

// ---------- Pengelola ----------
/** Keputusan pagi Pengelola. Keahliannya menentukan seberapa sering ia memilih dengan tepat. */
function manage(state, b) {
  const boss = managerOf(state, b);
  b.did = [];
  if (!boss) return null;
  const skill = ratePerson(boss, b.field, TOP).out, wise = () => random(state) < skill;
  const spare = () => state.money - b.reserve, bill = () => ownShops(state).reduce((n, q) => n + q.guards * guardFee(state) + crewOf(state, q).reduce((k, p) => k + wageOf(state, p), PORTER_WAGE), LIVING), wages = () => crewOf(state, b).reduce((s, p) => s + wageOf(state, p), PORTER_WAGE);
  const does = (type, args, text) => { if (COMMANDS[type](state, args).ok) b.did.push(text); };
  const best = (tier) => {
    const list = applicants(state, b, tier).sort((x, y) => ratePerson(y, b.field, tier).out - ratePerson(x, b.field, tier).out);
    const p = list[wise() ? 0 : Math.min(1, list.length - 1)];
    return p && ratePerson(p, b.field, tier).out >= 0.5 ? p : list.find((q) => ratePerson(q, b.field, tier).out >= 0.5);
  };
  if (b.duty.includes('orang')) {
    for (const p of crewOf(state, b)) if (p.exp >= 100 && p.tier === p.job.tier && p.tier < CRAFT_TIERS && staffed(state, b, p.tier + 1) < slotsOf(b, p.tier + 1)) does('promote', { person: p.id }, `menaikkan ${p.name}`);
    let hired = 0;
    // Kas menipis dan usaha merugi: kurangi satu orang yang upahnya paling tidak sepadan.
    const losing = b.last < 0 && b.trend < -60 && state.round - b.since > 5;
    if (losing && state.money < Math.max(b.reserve, bill() * 0.8)) {
      const worth = (p) => ratePerson(p, b.field, p.job.tier).out * TIERS[p.job.tier - 1].worth / wageOf(state, p);
      const p = crewOf(state, b).filter((q) => q !== boss).sort((x, y) => worth(x) - worth(y))[0];
      if (p) does('fire', { person: p.id }, `mengurangi ${p.name}`);
      hired = 3;
    }
    for (let tier = 1; tier <= CRAFT_TIERS; tier++) {
      while (hired < 3 && !(losing && state.money < bill() * 0.8) && staffed(state, b, tier) < slotsOf(b, tier)) {
        const p = best(tier);
        // Tagihan semua usaha ikut dihitung, supaya dua Pengelola tidak memakai uang yang sama.
        if (!p || spare() < (bill() + wageOf(state, p, tier)) * 0.8) break;
        does('hire', { id: b.id, person: p.id, tier }, `merekrut ${p.name}`);
        hired++;
      }
    }
    const weak = crewOf(state, b).filter((p) => p !== boss && p.job.tier <= CRAFT_TIERS).sort((x, y) => ratePerson(x, b.field, x.job.tier).out - ratePerson(y, b.field, y.job.tier).out)[0];
    if (weak && !hired) {
      const { tier } = weak.job, p = best(tier), out = (q) => ratePerson(q, b.field, tier).out;
      if (p && out(p) > out(weak) + 0.18 && spare() > wages()) {
        COMMANDS.fire(state, { person: weak.id });
        does('hire', { id: b.id, person: p.id, tier }, `mengganti ${weak.name} dengan ${p.name}`);
      }
    }
  }
  if (b.duty.includes('niaga')) {
    const o = orderOf(state, b);
    if (o && !o.taken) {
      const recipe = RECIPES[madeBy(b.field, o.good)], days = ((o.qty / recipe.out[o.good]) * recipe.labour) / 550;
      if (days < 1.3 || !wise()) does('takeOrder', { id: b.id }, `menerima pesanan ${o.qty} ${GOODS[o.good].name.toLowerCase()}`);
    }
    if (b.field === 'dagang' && b.route !== 'tahan') {
      const rich = Object.keys(PORTS).filter((k) => (!PORTS[k].wind || PORTS[k].wind === seasonOf(state)) && spare() > wages() * 1.5 * PORTS[k].rounds);
      const route = rich.sort((x, y) => PORTS[y].price - PORTS[x].price)[0] ?? 'muara';
      if (route !== b.route && wise()) does('setRoute', { id: b.id, port: route }, `memilih rute ${PORTS[route].name}`);
    }
  }
  if (b.duty.includes('kawal')) {
    const risky = ['besi', 'jamu', 'dagang'].includes(b.field) && state.player.shadow.rank < SHADOW.length;
    const threat = state.gang * difficultyOf(state).crime * (hiredThugs(state) ? 1.5 : 1), count = !risky || threat < 18 ? 0 : threat < 70 ? 1 : 2;
    if (count !== b.guards) does('setGuards', { id: b.id, count }, count ? `memakai ${count} pengawal` : 'melepas pengawal');
  }
  if (b.duty.includes('bangun') && b.level < SLOTS.length && spare() > shopCost(state, b.field, 2) + wages() * 2) does('upgrade', { id: b.id }, 'meningkatkan bangunan');
  return b.did.length ? { shop: shopName(b), text: `${boss.name}: ${b.did.join(', ')}.` } : null;
}

// ---------- Perintah pemain ----------
const ok = { ok: true };
const no = (reason) => ({ ok: false, reason });
const goToWork = (state) => {
  const { job } = state.player;
  if (state.minute >= WORK_START - 40 && state.minute < WORK_END - 60) walkTo(state.player, siteOf(shopById(state, job.shop), job.tier));
};

export const COMMANDS = {
  walk(state, { node }) {
    const { player } = state;
    if (!player.job || state.minute >= WORK_END) player.evening = node;
    walkTo(player, node);
    return ok;
  },
  apply(state, { field }) {
    const b = employerOf(state, field), { player } = state, tier = reached(player.know[field]);
    if (state.rivals[rivalOf(field)].relation <= -60) return no(`${RIVALS[rivalOf(field)].name} tidak mau menerima Anda. Perbaiki hubungan dulu.`);
    if (player.job?.shop === b.id && player.job.tier === tier) return no('Anda sudah bekerja di jenjang ini.');
    const raised = player.job?.shop === b.id;
    settle(state);
    player.job = { shop: b.id, tier };
    player.absent = 0;
    state.done.kerja = true;
    state.done.jenjang = Math.max(state.done.jenjang ?? 0, tier);
    log(state, raised ? `Anda naik menjadi ${tierName(field, tier)} di ${shopName(b)}.` : `Anda diterima sebagai ${tierName(field, tier)} di ${shopName(b)}.`, 'untung');
    goToWork(state);
    return ok;
  },
  resign(state) {
    if (!state.player.job) return no('Anda sedang tidak bekerja.');
    settle(state);
    state.player.job = null;
    log(state, 'Anda berhenti dari pekerjaan.');
    return ok;
  },
  setFocus(state, { focus }) {
    if (!Object.hasOwn(FOCUS, focus)) return no('Cara kerja tidak dikenal.');
    state.player.focus = focus;
    return ok;
  },
  answer(state, { option }) {
    const event = EVENTS[state.event], choice = event?.options[option];
    if (!choice) return no('Pilihan tidak dikenal.');
    if (choice.money < 0 && state.money < -choice.money) return no('Uang Anda tidak cukup.');
    const { player } = state;
    state.event = null;
    state.money += choice.money ?? 0;
    state.ledger.lain += choice.money ?? 0;
    const seen = choice.caught && random(state) < choice.caught, result = seen ? choice.caughtResult : choice.result;
    state.fame = clamp(state.fame + (seen ? choice.caughtFame : choice.fame ?? 0), 0, 100);
    if (choice.learn && player.job) {
      const levels = player.know[shopById(state, player.job.shop).field], t = Math.min(player.job.tier, reached(levels)) - 1;
      if (levels[t] < 100) levels[t] = clamp(levels[t] + choice.learn, 0, 99.5);
    }
    log(state, result);
    return { ok: true, text: result };
  },
  buyShop(state, { lot }) {
    const { owner, field } = LOTS[lot];
    if (owner || state.shops.some((b) => b.lot === lot)) return no('Tempat ini sudah ada pemiliknya.');
    const cost = shopCost(state, field);
    if (state.money < cost) return no('Uang belum cukup.');
    state.money -= cost;
    state.ledger.bangunan += cost;
    const b = addShop(state, lot);
    state.done.usaha = true;
    log(state, `Anda kini memiliki ${shopName(b).toLowerCase()} sendiri!`, 'untung');
    return { ok: true, id: b.id };
  },
  upgrade(state, { id }) {
    const b = shopById(state, id);
    if (b.owner || b.level >= SLOTS.length) return no('Sudah tingkat tertinggi untuk saat ini.');
    const cost = shopCost(state, b.field, 2);
    if (state.money < cost) return no('Uang belum cukup.');
    state.money -= cost;
    state.ledger.bangunan += cost;
    b.level++;
    log(state, `Usaha naik tingkat menjadi ${shopName(b)}.`, 'untung');
    return ok;
  },
  fillSelf(state, { id, tier }) {
    const b = shopById(state, id);
    if (b.owner || !(Number.isInteger(tier) && tier >= 1 && tier <= TOP)) return no('Tempat kerja tidak dikenal.');
    if (staffed(state, b, tier) >= slotsOf(b, tier)) return no('Jenjang ini sudah penuh.');
    settle(state);
    state.player.job = { shop: b.id, tier };
    goToWork(state);
    return ok;
  },
  hire(state, { id, person, tier }) {
    const b = shopById(state, id), p = state.people.find((q) => q.id === person);
    if (b.owner || !(Number.isInteger(tier) && tier >= 1 && tier <= TOP)) return no('Tempat kerja tidak dikenal.');
    if (!p || p.job) return no('Orang ini sudah bekerja.');
    if (staffed(state, b, tier) >= slotsOf(b, tier)) return no('Jenjang ini sudah penuh.');
    p.job = { shop: b.id, tier };
    state.done.rekrut = true;
    if (tier === TOP) state.done.pengelola = true;
    log(state, `${p.name} mulai bekerja sebagai ${tierName(b.field, tier)}.`);
    return ok;
  },
  fire(state, { person }) {
    const p = state.people.find((q) => q.id === person);
    if (!p?.job || shopById(state, p.job.shop).owner) return no('Orang ini tidak bekerja untuk Anda.');
    const pay = Math.round(wageOf(state, p) / 2);
    state.money -= pay;
    state.ledger.pesangon += pay;
    shopById(state, p.job.shop).net -= pay;
    p.job = null;
    log(state, `${p.name} berhenti dengan pesangon ${pay} kepeng.`);
    return ok;
  },
  promote(state, { person }) {
    const p = state.people.find((q) => q.id === person), b = p?.job && shopById(state, p.job.shop);
    if (!b || b.owner) return no('Orang ini tidak bekerja untuk Anda.');
    const next = p.job.tier + 1;
    if (p.exp < 100 || p.job.tier !== p.tier || next > TOP) return no('Keahliannya belum cukup untuk naik.');
    if (staffed(state, b, next) >= slotsOf(b, next)) return no(`Tempat ${tierName(b.field, next)} masih terisi.`);
    p.tier = next;
    p.exp = 0;
    p.job.tier = next;
    log(state, `${p.name} naik menjadi ${tierName(b.field, next)}.`, 'untung');
    return ok;
  },
  /** Sebagai Pengelola: ganti satu bawahan per ronde dengan pelamar terbaik. */
  replace(state, { person, by }) {
    const { job } = state.player, b = job && shopById(state, job.shop);
    if (!b?.owner || job.tier <= CRAFT_TIERS) return no('Hanya Pengelola yang boleh mengganti pekerja.');
    if (b.swapped) return no('Hanya satu pergantian setiap ronde.');
    const out = state.people.find((q) => q.id === person && q.job?.shop === b.id), into = state.people.find((q) => q.id === by && !q.job);
    if (!out || !into) return no('Orang ini tidak tersedia.');
    into.job = out.job;
    out.job = null;
    b.swapped = true;
    log(state, `${into.name} menggantikan ${out.name}.`);
    return ok;
  },
  toggleRecipe(state, { id, recipe }) {
    const { off } = shopById(state, id), i = off.indexOf(recipe);
    if (i < 0) off.push(recipe); else off.splice(i, 1);
    return ok;
  },
  toggleHold(state, { id, good }) {
    const { hold } = shopById(state, id), i = hold.indexOf(good);
    if (i < 0) hold.push(good); else hold.splice(i, 1);
    return ok;
  },
  setPrice(state, { id, level }) {
    if (!Object.hasOwn(PRICE_LEVELS, level)) return no('Harga tidak dikenal.');
    shopById(state, id).price = level;
    return ok;
  },
  ...RIVAL_COMMANDS,
  setTarget(state, { rival }) {
    const { shadow } = state.player;
    if (rival !== null && !Object.hasOwn(RIVALS, rival)) return no('Wangsa tidak dikenal.');
    if (shadow.rank < 3) return no('Hanya Penyusup ke atas yang boleh memilih sasaran.');
    shadow.target = rival;
    return ok;
  },
  toggleDuty(state, { id, duty }) {
    if (!Object.hasOwn(DUTIES, duty)) return no('Tugas tidak dikenal.');
    const list = shopById(state, id).duty, i = list.indexOf(duty);
    if (i < 0) list.push(duty); else list.splice(i, 1);
    return ok;
  },
  setReserve(state, { id, amount }) {
    if (!RESERVES.includes(amount)) return no('Jumlah tidak dikenal.');
    shopById(state, id).reserve = amount;
    return ok;
  },
  setGuards(state, { id, count }) {
    const b = shopById(state, id);
    if (b.owner || !Number.isInteger(count) || count < 0 || count > MAX_GUARDS) return no('Jumlah pengawal tidak dikenal.');
    b.guards = count;
    return ok;
  },
  joinGang(state) {
    const { shadow } = state.player;
    if (shadow.rank) return no('Anda sudah menjadi anggota.');
    Object.assign(shadow, newShadow(), { rank: 1, night: 'tugas' });
    log(state, 'Anda bergabung dengan Gerombolan Rawa Kelam.');
    return ok;
  },
  leaveGang(state) {
    const { shadow } = state.player;
    if (!shadow.rank) return no('Anda bukan anggota.');
    Object.assign(shadow, { rank: 0, trust: 0, night: null });
    log(state, 'Anda meninggalkan Gerombolan Rawa Kelam. Kepercayaan mereka hilang.');
    return ok;
  },
  setNight(state, { night }) {
    const { shadow } = state.player;
    if (!shadow.rank || ![null, 'tugas', 'sembunyi'].includes(night)) return no('Pilihan malam tidak dikenal.');
    shadow.night = night;
    return ok;
  },
  bribe(state) {
    const { shadow } = state.player, cost = bribeCost(state);
    if (shadow.wanted < 10) return no('Penjaga belum memperhatikan Anda.');
    if (state.money < cost) return no('Uang belum cukup.');
    state.money -= cost;
    state.ledger.gelap -= cost;
    shadow.wanted = Math.max(0, shadow.wanted - 40);
    log(state, `Suap ${cost} kepeng membuat penjaga menoleh ke arah lain.`);
    return ok;
  },
  toggleHoard(state, { id, good }) {
    const b = shopById(state, id), i = b.hoard.indexOf(good);
    if (b.owner || b.field !== 'dagang' || !MARKET_GOODS.includes(good)) return no('Barang ini tidak bisa ditimbun.');
    if (i < 0 && b.hoard.length >= 4) return no('Gudang hanya bisa menimbun empat macam barang.');
    if (i < 0) b.hoard.push(good); else b.hoard.splice(i, 1);
    return ok;
  },
  setRoute(state, { id, port }) {
    if (port !== 'tahan' && !Object.hasOwn(PORTS, port)) return no('Tujuan tidak dikenal.');
    shopById(state, id).route = port;
    return ok;
  },
  takeOrder(state, { id }) {
    const b = shopById(state, id), o = orderOf(state, b);
    if (!o || o.taken) return no('Tidak ada tawaran.');
    o.taken = true;
    // Stok yang sudah ada langsung dipakai.
    while ((b.stock[o.good] ?? 0) > 0 && o.done < o.qty) { b.stock[o.good]--; keep(state, b, o.good); }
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
};

/** Membayar upah yang sudah terkumpul sebelum pemain pindah kerja di tengah hari. */
function settle(state) {
  const pay = salary(state);
  if (pay) { state.money += pay; state.ledger.lain += pay; log(state, `Upah hari ini dibayar: ${pay} kepeng.`, 'untung'); }
  state.player.today = newToday();
}

export const command = (state, type, args = {}) => COMMANDS[type](state, args);
