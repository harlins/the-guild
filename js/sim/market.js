import { GOODS, MARKET_GOODS, NEWS } from '../data/goods.js';

const ELASTICITY = 0.7;
const HOURLY_FLOW = 0.09; // bagian stok wajar yang datang dan terjual tiap jam

export const priceAt = (good, stock) =>
  GOODS[good].base * Math.min(2, Math.max(0.5, (GOODS[good].market / Math.max(1, stock)) ** ELASTICITY));
export const price = (state, good) => priceAt(good, state.market[good]);
export const fee = (state) => 0.07 - 0.008 * state.player.attrs.niaga;

/** Pemasok luar menambah stok dan warga menghabiskannya; keduanya menanggapi harga. */
export function flow(state, hours = 1) {
  const news = NEWS[state.news];
  for (let h = 0; h < hours; h++) {
    for (const g of MARKET_GOODS) {
      const rel = price(state, g) / GOODS[g].base;
      const hit = news.good === g;
      const supply = rel * (hit ? news.supply ?? 1 : 1);
      const demand = (1 / rel) * (hit ? news.demand ?? 1 : 1);
      state.market[g] = Math.max(1, state.market[g] + GOODS[g].market * HOURLY_FLOW * (supply - demand));
    }
  }
}

/** Menjual satu per satu supaya jumlah besar menekan harga, berhenti di bawah `floor`. Mengembalikan pendapatan bersih. */
export function sell(state, good, qty, floor = 0) {
  let total = 0;
  for (let i = 0; i < qty && price(state, good) >= floor; i++) { total += price(state, good); state.market[good]++; }
  return Math.round(total * (1 - fee(state)));
}

/** Membeli sampai `qty`, dibatasi stok, uang, dan harga tertinggi. */
export function buy(state, good, qty, budget, maxPrice = 0) {
  let cost = 0, got = 0;
  while (got < qty && state.market[good] > 2) {
    const p = price(state, good) * (1 + fee(state));
    if (Math.round(cost + p) > budget || (maxPrice && p > maxPrice)) break;
    cost += p;
    got++;
    state.market[good]--;
  }
  return { got, cost: Math.round(cost) };
}
