// Panel DOM. Struktur digambar ulang saat berubah; angka hidup diperbarui lewat `live`.
import { CRAFT_TIERS, EVENTS, FIELDS, FOCUS, MAX_GUARDS, PORTS, SHADOW, SLOTS, TIERS, tierName } from '../data/careers.js';
import { DUTIES, RESERVES, RIVALS, TRUCE_ROUNDS, traitOf } from '../data/rivals.js';
import { DIFFICULTY, GOODS, MARKET_GOODS, NEWS, RECIPES } from '../data/goods.js';
import { LOTS, PLACES } from '../sim/map.js';
import { fee, price } from '../sim/market.js';
import * as S from '../sim/sim.js';
import { isMoving } from '../sim/move.js';
import { $, clock, h, num, price1, signed } from './dom.js';

export function createUI(app) {
  const panel = $('panel');
  let lives = [], signature = null;
  const live = (fn, tag = 'span', props = {}) => {
    const el = h(tag, props);
    const update = () => { const v = String(fn()); if (el.textContent !== v) el.textContent = v; };
    update();
    lives.push(update);
    return el;
  };
  const meter = (fn, label) => {
    const bar = h('i'), el = h('div', { class: 'meter', role: 'progressbar', 'aria-label': label }, bar);
    const update = () => { const v = Math.min(1, fn()); bar.style.transform = `scaleX(${v})`; el.setAttribute('aria-valuenow', Math.round(v * 100)); };
    update();
    lives.push(update);
    return el;
  };
  const act = (type, args) => {
    const result = S.command(app.state, type, args);
    if (!result.ok) toast(result.reason);
    signature = null;
    refresh();
    return result;
  };

  // ---------- Panel ----------
  const heading = (title, sub) => h('header', { class: 'panel-head' },
    h('div', {}, h('h2', {}, title), h('p', {}, sub)),
    h('button', { class: 'icon', 'aria-label': 'Tutup panel', onclick: () => app.select(null) }, '×'));

  const percent = (v) => `${Math.round(v * 100)}%`;
  const list = (goods) => Object.entries(goods).map(([g, n]) => `${n} ${GOODS[g].name.toLowerCase()}`).join(' + ');
  const segmented = (label, options, current, onPick) => h('div', { class: 'segmented', role: 'group', 'aria-label': label },
    Object.entries(options).map(([key, name]) => h('button', { 'aria-pressed': String(key === current), onclick: () => onPick(key) }, name)));
  const goTo = (node) => h('button', { onclick: () => act('walk', { node }) }, 'Pergi ke sini');
  const seekWork = (field, label) => h('button', { class: 'small', onclick: () => act('apply', { field }) }, label);

  // ---------- Karier, Usaha, Wangsa ----------
  let tab = 'karier';
  const tabs = () => segmented('Bagian', { karier: 'Karier', usaha: 'Usaha', wangsa: 'Wangsa' }, tab, (key) => { tab = key; signature = null; panel.scrollTop = 0; refresh(); });
  const mainPanel = () => (tab === 'usaha' ? businessPanel() : tab === 'wangsa' ? dynastyPanel() : careerPanel());

  function businessPanel() {
    const { state } = app, own = S.ownShops(state), free = Object.keys(LOTS).filter((l) => !LOTS[l].owner && !state.shops.some((b) => b.lot === l));
    return [heading('Usaha Anda', own.length ? `${own.length} dari ${Object.keys(FIELDS).length} bidang` : 'Belum punya usaha'), tabs(),
      !own.length && h('p', {}, 'Kumpulkan modal dari bekerja, lalu beli kavling kosong di bawah. Satu bidang hanya boleh punya satu usaha.'),
      own.length > 0 && h('ul', { class: 'rows' }, own.map((b) => {
        const boss = S.managerOf(state, b), slots = TIERS.slice(0, CRAFT_TIERS).reduce((n, _, i) => n + S.slotsOf(b, i + 1), 0), filled = TIERS.slice(0, CRAFT_TIERS).reduce((n, _, i) => n + S.staffed(state, b, i + 1), 0);
        const lead = boss ? `dikelola ${boss.name}` : state.player.job?.shop === b.id && state.player.job.tier === TIERS.length ? 'Anda kelola sendiri' : 'tanpa Pengelola';
        return h('li', {}, h('span', {}, S.shopName(b), h('small', {}, `${filled}/${slots} pekerja · ${lead}`),
          h('small', { class: b.last < 0 ? 'down' : 'up' }, b.since === state.round ? 'Baru dibuka' : `Ronde lalu ${signed(b.last)} sebelum pajak`)),
        h('button', { class: 'small', onclick: () => app.select(b.lot) }, 'Atur'));
      })),
      free.length > 0 && h('section', {}, h('h3', {}, 'Kavling kosong'), h('ul', { class: 'rows' }, free.map((l) => h('li', {},
        h('span', {}, FIELDS[LOTS[l].field].name, h('small', {}, `${num(S.shopCost(state, LOTS[l].field))} kepeng, sebaiknya punya ${num(S.shopCost(state, LOTS[l].field) + FIELDS[LOTS[l].field].capital)}`)),
        h('button', { class: 'small', onclick: () => app.select(l) }, 'Lihat')))))];
  }

  const mood = (v) => (v <= -60 ? 'bermusuhan' : v <= -20 ? 'tegang' : v < 25 ? 'biasa' : v < 60 ? 'baik' : 'akrab');
  function dynastyPanel() {
    const { state } = app, { player } = state, plotted = state.plotted === state.round;
    const rank = [{ name: `Wangsa ${player.wangsa}`, worth: S.netWorth(state), me: true }, ...Object.entries(RIVALS).map(([id, r]) => ({ name: r.name, worth: S.rivalWorth(state, id) }))].sort((a, b) => b.worth - a.worth);
    return [heading('Wangsa', 'Kekayaan dan hubungan'), tabs(),
      h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Peringkat'), h('th', {}, 'Kekayaan'))),
        h('tbody', {}, rank.map((r, i) => h('tr', { class: r.me ? 'me' : '' }, h('th', { scope: 'row' }, `${i + 1}. ${r.name}`), h('td', {}, num(r.worth)))))),
      h('p', { class: 'muted' }, plotted ? 'Intrik ronde ini sudah dijalankan.' : 'Hanya satu intrik setiap ronde. Menyerang wangsa yang sedang berdamai merusak nama baik.'),
      ...Object.entries(RIVALS).map(([id, def]) => {
        const r = state.rivals[id], calm = S.atTruce(state, id);
        const signs = [calm && `Damai sampai ronde ${r.truce}.`, r.war > 0 && 'Sedang membanting harga.', r.hired > 0 && 'Menyewa gerombolan.', r.hurt > 0 && 'Pemasukannya sedang anjlok.'].filter(Boolean).join(' ');
        const deed = (type, label, cost, off) => h('button', { class: 'small', disabled: off, onclick: () => { const result = act(type, { rival: id }); if (result.ok && result.text) toast(result.text); } }, `${label} · ${cost}`);
        return h('section', {}, h('h3', {}, `${def.name} `, h('span', { class: 'muted' }, def.style)),
          h('p', {}, def.about), h('small', {}, `Bidang: ${def.fields.map((f) => FIELDS[f].name).join(' dan ')}`),
          h('p', {}, `Hubungan ${Math.round(r.relation) > 0 ? '+' : ''}${Math.round(r.relation)}, ${mood(r.relation)}. ${signs}`), meter(() => (r.relation + 100) / 200, `Hubungan dengan ${def.name}`),
          h('div', { class: 'actions wrap' }, deed('gift', 'Hadiah', S.PLOTS.hadiah, r.gift === state.round), deed('truce', 'Damai', S.PLOTS.damai, calm || r.relation < 25)),
          h('div', { class: 'actions wrap' }, deed('rumour', 'Sebar kabar', S.PLOTS.kabar, plotted), deed('poach', 'Bajak pekerja', S.PLOTS.bajak, plotted || !S.poachable(state, id)), deed('priceWar', 'Tekan harga', S.PLOTS.harga, plotted)));
      }),
      h('p', { class: 'muted' }, `Bekerja di usaha sebuah wangsa perlahan memperbaiki hubungan. Damai butuh hubungan 25 dan berlaku ${TRUCE_ROUNDS} ronde.`)];
  }

  function careerPanel() {
    const { state } = app, { player } = state, { job } = player, shop = job && S.shopById(state, job.shop);
    const nodes = [heading('Karier', shop ? `${tierName(shop.field, job.tier)} di ${S.shopName(shop)}` : 'Belum bekerja'), tabs()];
    if (shop) nodes.push(jobSection(shop, job));
    else nodes.push(h('p', {}, 'Pilih bidang di bawah dan lamar pekerjaan. Buruh diterima tanpa pengalaman. Sambil menunggu, memikul muatan di Dermaga memberi sedikit uang.'));
    nodes.push(h('section', {}, h('h3', {}, 'Keahlian'), Object.entries(FIELDS).map(([field, def]) => {
      const levels = player.know[field], top = S.reached(levels), employer = S.employerOf(state, field), here = shop?.owner && shop.field === field;
      const wage = Math.round(TIERS[top - 1].wage * S.difficultyOf(state).pay);
      return h('div', { class: 'field' },
        h('div', { class: 'field-head' }, h('strong', {}, def.name), here && job.tier === top ? h('span', { class: 'muted' }, 'Tempat kerja Anda')
          : seekWork(field, here ? `Naik jadi ${tierName(field, top)}` : `Lamar ${tierName(field, top)}`)),
        h('small', {}, `${S.shopName(employer)} · upah ${wage}/ronde · ${def.about}`),
        h('div', { class: 'ladder' }, TIERS.map((_, i) => h('div', { class: i + 1 === top ? 'now-tier' : '' }, meter(() => levels[i] / 100, `${tierName(field, i + 1)} ${def.name}`), h('small', {}, tierName(field, i + 1))))));
    })));
    nodes.push(h('section', {}, h('h3', {}, 'Jalur gelap'), h('p', {}, player.shadow.rank ? `${S.shadowRank(state).name} Gerombolan Rawa Kelam.` : 'Kabarnya ada gerombolan di Rawa Kelam yang mencari orang baru.'), h('div', { class: 'actions' }, h('button', { onclick: () => app.select('rawa') }, 'Lihat Rawa Kelam'))));
    return nodes;
  }

  function jobSection(shop, job) {
    const { state } = app, { player } = state, own = !shop.owner, levels = player.know[shop.field];
    const rate = () => S.playerRate(state, shop.field, job.tier), top = S.reached(levels);
    const status = () => {
      if (S.playerWorking(state)) return own || job.tier > CRAFT_TIERS ? 'Sedang bekerja.' : `Sedang bekerja: ${player.today.good} barang baik, ${player.today.bad} cacat.`;
      if (state.minute < S.WORK_START) return 'Kerja mulai pukul 06.30. Anda berangkat sendiri.';
      if (state.minute >= S.WORK_END) return 'Jam kerja selesai. Malam ini milik Anda.';
      return 'Anda tidak di tempat kerja, jadi tidak ada upah dan keahlian.';
    };
    return h('section', {},
      h('p', { class: 'now' }, live(status)),
      h('p', {}, `Keahlian ${tierName(shop.field, Math.min(job.tier, top))}: `, live(() => `${Math.floor(levels[Math.min(job.tier, top) - 1])}%`)),
      meter(() => levels[Math.min(job.tier, top) - 1] / 100, 'Keahlian'),
      h('p', { class: job.tier > top ? 'down' : 'muted' }, live(() => `Hasil ${percent(rate().out)}, cacat ${percent(rate().defect)}${job.tier > top ? '. Jenjang ini di atas keahlian Anda.' : ''}`)),
      own ? null : h('p', { class: 'muted' }, 'Upah hari ini: ', live(() => num(S.salary(state))), ' kepeng'),
      h('h3', {}, 'Cara kerja'),
      segmented('Cara kerja', Object.fromEntries(Object.entries(FOCUS).map(([k, f]) => [k, f.name])), player.focus, (focus) => act('setFocus', { focus })),
      h('p', { class: 'muted' }, FOCUS[player.focus].about),
      shop.owner && job.tier > CRAFT_TIERS && crewSection(shop),
      h('div', { class: 'actions' },
        h('button', { class: 'primary', onclick: () => app.skip() }, live(() => (state.minute < S.WORK_END ? 'Lewati sampai pulang' : 'Lewati sampai besok'))),
        h('button', { onclick: () => act('resign') }, own ? 'Berhenti mengisi' : 'Berhenti')));
  }

  /** Pengelola di usaha orang lain boleh mengganti satu bawahan setiap ronde. */
  function crewSection(shop) {
    const { state } = app;
    return h('div', { class: 'stack' }, h('h3', {}, 'Bawahan Anda'),
      h('p', { class: 'muted' }, shop.swapped ? 'Pergantian ronde ini sudah dipakai.' : 'Upah Anda mengikuti mutu mereka. Boleh mengganti satu orang setiap ronde.'),
      h('ul', { class: 'rows' }, S.crewOf(state, shop).sort((a, b) => a.job.tier - b.job.tier).map((p) => {
        const best = S.applicants(state, shop, p.job.tier)[0];
        return h('li', {}, h('span', {}, p.name, h('small', {}, `${tierName(shop.field, p.job.tier)} · hasil ${percent(S.ratePerson(p, shop.field, p.job.tier).out)}`)),
          !shop.swapped && best && h('button', { class: 'small', onclick: () => act('replace', { person: p.id, by: best.id }) }, `Ganti (${percent(S.ratePerson(best, shop.field, p.job.tier).out)})`));
      })));
  }

  // ---------- Usaha ----------
  function lotPanel(id) {
    const { state } = app, lot = LOTS[id], def = FIELDS[lot.field], levels = state.player.know[lot.field], top = S.reached(levels);
    const crew = TIERS.slice(0, CRAFT_TIERS).reduce((sum, t) => sum + t.wage, 0), modal = S.shopCost(state, lot.field) + def.capital;
    return [heading(lot.name, `Kavling kosong · ${def.name}`), h('p', {}, def.about),
      h('p', {}, top > 1 ? `Keahlian Anda di bidang ini: ${tierName(lot.field, top)}.` : 'Anda belum punya keahlian di bidang ini. Kalau mengisi tempat kerja sendiri, hasilnya sangat buruk.'),
      h('p', { class: 'muted' }, `Satu tempat kerja untuk tiap jenjang, dua untuk ${tierName(lot.field, 1)}. Tim lengkap meminta sekitar ${num(crew)} kepeng per ronde.`),
      h('p', { class: state.money < modal ? 'down' : 'muted' }, `Sebaiknya punya sekitar ${num(modal)} kepeng sebelum membeli: harga usaha ditambah ${num(def.capital)} untuk upah dan bahan hari pertama.`),
      h('button', { class: 'primary', onclick: () => act('buyShop', { lot: id }) }, `Beli ${def.shops[0].toLowerCase()} · ${num(S.shopCost(state, lot.field))} kepeng`)];
  }

  function employerPanel(b) {
    const { state } = app, { job, know } = state.player, top = S.reached(know[b.field]), here = job?.shop === b.id;
    return [heading(S.shopName(b), `${FIELDS[b.field].name} · milik ${b.owner}, ${RIVALS[S.rivalOf(b.field)].name}`), h('p', {}, FIELDS[b.field].about),
      here && job.tier === top ? h('p', {}, `Anda bekerja di sini sebagai ${tierName(b.field, top)}.`)
        : h('button', { class: 'primary', onclick: () => { if (act('apply', { field: b.field }).ok) app.select('karier'); } }, `${here ? 'Minta naik menjadi' : 'Lamar sebagai'} ${tierName(b.field, top)}`),
      h('div', { class: 'actions' }, goTo(b.node)),
      h('section', {}, h('h3', {}, 'Pekerjaan di sini'), h('ul', { class: 'rows' }, TIERS.map((t, i) => h('li', {},
        h('span', {}, tierName(b.field, i + 1), h('small', {}, i < CRAFT_TIERS ? S.recipesOf(b.field, i + 1).map((r) => RECIPES[r].name).join(', ') : 'Mengatur orang dan mutu')),
        h('span', { class: 'muted' }, `${num(t.wage * S.difficultyOf(state).pay)}/ronde`)))))];
  }

  let hiring = 0; // jenjang yang daftar pelamarnya sedang dibuka
  const trait = (p) => { const { name } = traitOf(p); return name === 'biasa saja' ? '' : `, ${name}`; };
  const worker = (b, tier, p, button) => {
    const r = S.ratePerson(p, b.field, tier);
    return h('li', {}, h('span', {}, p.name, h('small', { class: r.gap ? 'down' : '' }, `${tierName(b.field, p.tier)}, keahlian ${Math.round(p.exp)}%${trait(p)} · hasil ${percent(r.out)}, cacat ${percent(r.defect)} · ${S.wageOf(app.state, p, tier)}/ronde`)), button);
  };
  /** Pengelola mengurus usaha setiap pagi sesuai tugas yang diserahkan. */
  function managerSection(b) {
    const { state } = app, tier = TIERS.length, boss = S.managerOf(state, b), mine = state.player.job?.shop === b.id && state.player.job.tier === tier, empty = !boss && !mine;
    return h('section', {}, h('h3', {}, 'Pengelola'),
      boss && h('ul', { class: 'rows' }, worker(b, tier, boss, h('button', { class: 'small', onclick: () => act('fire', { person: boss.id }) }, 'Pecat'))),
      mine && h('p', {}, 'Anda sendiri yang mengelola. Semua orang bekerja lebih cepat, tetapi keputusan tetap di tangan Anda.'),
      empty && h('p', {}, 'Rekrut Pengelola supaya usaha ini berjalan tanpa Anda urus. Kehadirannya juga mempercepat kerja semua orang.'),
      empty && h('div', { class: 'actions' },
        h('button', { class: 'small', onclick: () => { hiring = hiring === tier ? 0 : tier; signature = null; refresh(); } }, hiring === tier ? 'Tutup pelamar' : 'Cari Pengelola'),
        h('button', { class: 'small', onclick: () => act('fillSelf', { id: b.id, tier }) }, 'Kelola sendiri')),
      empty && hiring === tier && h('ul', { class: 'rows' }, S.applicants(state, b, tier).map((p) => worker(b, tier, p, h('button', { class: 'small', onclick: () => { hiring = 0; act('hire', { id: b.id, person: p.id, tier }); } }, 'Rekrut')))),
      boss && [
        b.did.length > 0 && h('p', { class: 'now' }, `Pagi ini: ${b.did.join(', ')}.`),
        h('h4', {}, 'Tugas yang diserahkan'),
        ...Object.entries(DUTIES).map(([key, d]) => h('label', { class: 'recipe' }, h('input', { type: 'checkbox', checked: b.duty.includes(key), onchange: () => act('toggleDuty', { id: b.id, duty: key }) }), h('span', {}, d.name, h('small', {}, d.about)))),
        h('h4', {}, 'Kas yang tidak boleh dipakai'),
        segmented('Kas cadangan', Object.fromEntries(RESERVES.map((n) => [n, num(n)])), String(b.reserve), (n) => act('setReserve', { id: b.id, amount: Number(n) })),
        h('p', { class: 'muted' }, 'Pengelola baru merekrut atau membangun kalau uang Anda masih di atas jumlah ini.')]);
  }
  function slotSection(b, tier) {
    const { state } = app, { player } = state, crew = S.crewOf(state, b, tier), mine = player.job?.shop === b.id && player.job.tier === tier;
    const slots = S.slotsOf(b, tier), free = slots - S.staffed(state, b, tier), self = S.playerRate(state, b.field, tier);
    const person = (p, button) => worker(b, tier, p, button);
    return h('section', {}, h('h3', {}, `${tier}. ${tierName(b.field, tier)} `, h('span', { class: 'muted' }, `${slots - free}/${slots}`)),
      h('p', { class: 'now' }, live(() => (b.work[tier] ? RECIPES[b.work[tier].recipe].name : S.staffed(state, b, tier) ? 'Menunggu jam kerja, bahan, atau stok berkurang' : 'Kosong'))),
      meter(() => (b.work[tier] ? b.work[tier].done / RECIPES[b.work[tier].recipe].labour : 0), `Kemajuan ${tierName(b.field, tier)}`),
      h('ul', { class: 'rows' },
        mine && h('li', {}, h('span', {}, 'Anda sendiri', h('small', { class: self.gap ? 'down' : '' }, `hasil ${percent(self.out)}, cacat ${percent(self.defect)}`)), h('button', { class: 'small', onclick: () => act('resign') }, 'Kosongkan')),
        crew.map((p) => person(p, p.exp >= 100 && p.tier === tier && S.staffed(state, b, tier + 1) < S.slotsOf(b, tier + 1)
          ? h('button', { class: 'small', onclick: () => act('promote', { person: p.id }) }, `Naikkan`)
          : h('button', { class: 'small', onclick: () => act('fire', { person: p.id }) }, 'Pecat')))),
      free > 0 && h('div', { class: 'actions' },
        h('button', { class: 'small', onclick: () => { hiring = hiring === tier ? 0 : tier; signature = null; refresh(); } }, hiring === tier ? 'Tutup pelamar' : 'Cari pekerja'),
        !mine && h('button', { class: 'small', onclick: () => act('fillSelf', { id: b.id, tier }) }, `Isi sendiri (hasil ${percent(self.out)})`)),
      free > 0 && hiring === tier && h('ul', { class: 'rows' }, S.applicants(state, b, tier).map((p) => person(p, h('button', { class: 'small', onclick: () => { hiring = 0; act('hire', { id: b.id, person: p.id, tier }); } }, 'Rekrut')))),
      h('details', {}, h('summary', {}, 'Resep'), S.recipesOf(b.field, tier).map((r) => h('label', { class: 'recipe' },
        h('input', { type: 'checkbox', checked: !b.off.includes(r), onchange: () => S.command(state, 'toggleRecipe', { id: b.id, recipe: r }) }),
        h('span', {}, RECIPES[r].name, h('small', {}, `${[list(RECIPES[r].in), RECIPES[r].cost && `${RECIPES[r].cost} kepeng`].filter(Boolean).join(' + ') || 'tanpa bahan'} → ${list(RECIPES[r].out) || `${RECIPES[r].coin} kepeng`}`))))));
  }

  // ---------- Pesanan, pelayaran, timbunan ----------
  function offer(b) {
    const { state } = app, o = S.orderOf(state, b);
    if (!o) return null;
    const goods = `${o.qty} ${GOODS[o.good].name.toLowerCase()}`;
    return h('div', { class: 'offer' }, o.taken
      ? [h('p', {}, `${S.shopName(b)}: `, live(() => `${o.done} dari ${goods}`), `, dibayar ${num(o.pay)} kepeng. ${o.due <= state.round ? 'Batasnya malam ini.' : 'Batasnya besok malam.'}`), meter(() => o.done / o.qty, 'Kemajuan pesanan')]
      : [h('p', {}, `${S.shopName(b)}: pesanan ${goods}, dibayar ${num(o.pay)} kepeng sekaligus. Batasnya besok malam. Kalau terlambat, nama baik turun.`),
        h('button', { class: 'small', onclick: (e) => { const box = e.target.closest('.offer'); if (act('takeOrder', { id: b.id }).ok) box.replaceChildren(h('p', {}, `Pesanan ${goods} diterima.`)); } }, 'Terima pesanan')]);
  }
  function voyageSection(b) {
    const { state } = app, wind = S.seasonOf(state), port = PORTS[b.route];
    const about = (p) => `${p.rounds} ronde, harga ${percent(p.price)}. ${!p.wind ? 'Aman di segala musim.' : p.wind === wind ? 'Angin sedang searah.' : 'Melawan angin, separuh kapal terlambat.'}${p.loss ? ` Risiko badai ${percent(p.loss)}.` : ''}`;
    return h('section', {}, h('h3', {}, 'Pelayaran'),
      h('p', { class: 'muted' }, `Peti dari ${tierName(b.field, CRAFT_TIERS)} berangkat setiap malam. Pembeli membayar 40% di muka, sisanya saat kapal kembali. Kalau kas menipis, kapal memilih rute terdekat.`),
      segmented('Tujuan', { ...Object.fromEntries(Object.entries(PORTS).map(([k, p]) => [k, p.name])), tahan: 'Tahan' }, b.route, (p) => act('setRoute', { id: b.id, port: p })),
      h('p', {}, port ? about(port) : 'Peti disimpan di gudang sampai Anda memilih tujuan.'),
      b.ships.length > 0 && h('ul', { class: 'rows' }, b.ships.map((v) => h('li', {}, h('span', {}, PORTS[v.port].name, h('small', {}, `${v.count} peti${v.late ? ', terlambat' : ''} · kembali ${v.due <= state.round ? 'malam ini' : `malam ronde ${v.due}`}`)), h('span', {}, `+${num(v.value)}`)))));
  }
  function hoardSection(b) {
    const { state } = app;
    return h('details', { open: hoarding, ontoggle: (e) => { hoarding = e.target.open; } }, h('summary', {}, `Timbun barang (${b.hoard.length}/4)`),
      h('p', { class: 'muted' }, 'Kuli membeli saat harga di bawah 90% harga biasa dan menjual saat di atas 110%. Pilih paling banyak empat.'),
      MARKET_GOODS.map((g) => h('label', { class: 'recipe' },
        h('input', { type: 'checkbox', checked: b.hoard.includes(g), disabled: !b.hoard.includes(g) && b.hoard.length >= 4, onchange: () => act('toggleHoard', { id: b.id, good: g }) }),
        h('span', {}, GOODS[g].name, h('small', {}, live(() => `harga ${percent(price(state, g) / GOODS[g].base)} dari biasa, stok ${num(b.stock[g] ?? 0)}`))))));
  }
  let hoarding = false;

  // ---------- Pengawal dan Penyamun ----------
  function guardSection(b) {
    const { state } = app, danger = () => { const p = S.dangerOf(state, b); return p ? `Peluang dirampok hari ini sekitar ${percent(1 - (1 - p) ** 7)}.` : 'Untuk saat ini aman dari perampokan.'; };
    return h('section', {}, h('h3', {}, 'Pengawal'),
      segmented('Jumlah pengawal', Object.fromEntries(Array.from({ length: MAX_GUARDS + 1 }, (_, i) => [i, String(i)])), String(b.guards), (n) => act('setGuards', { id: b.id, count: Number(n) })),
      h('p', {}, live(danger), ` Biaya ${num(b.guards * S.guardFee(state))} kepeng per ronde.`),
      h('p', { class: 'muted' }, `Pengawal menjaga kuli, peti, dan gudang. Tiap orang ${S.guardFee(state)} kepeng per ronde. Biasanya hanya sepadan untuk barang mahal.`));
  }
  function trustSection(b) {
    const { state } = app;
    return h('section', {}, h('h3', {}, 'Kepercayaan klien'), meter(() => b.trust / 100, 'Kepercayaan klien'),
      h('p', {}, live(() => `${Math.round(b.trust)} dari 100. Kekuatan gerombolan: ${Math.round(state.gang)} dari 100.`)),
      h('p', { class: 'muted' }, 'Tugas yang berhasil menaikkan bayaran, kegagalan menurunkannya. Penyergapan melemahkan gerombolan di seluruh kota.'));
  }
  function shadowPanel() {
    const { state } = app, { shadow } = state.player, task = S.shadowRank(state);
    const nodes = [heading(PLACES.rawa.name, task ? `${task.name} Gerombolan Rawa Kelam` : 'Tempat yang dihindari warga')];
    if (!task) {
      nodes.push(h('p', {}, 'Gerombolan mencari orang baru. Pekerjaannya malam hari, jadi Anda tetap bisa bekerja pada siang hari. Tidak ada upah tetap, hanya bagian hasil.'),
        h('p', { class: 'muted' }, 'Kalau tertangkap: denda, nama baik turun, dan Anda bisa dipecat.'),
        h('button', { class: 'primary', onclick: () => act('joinGang') }, 'Bergabung sebagai Pengintai'));
    } else {
      const top = shadow.rank === SHADOW.length;
      nodes.push(h('section', {},
        !top && [h('p', {}, 'Kepercayaan: ', live(() => `${Math.floor(shadow.trust)}%`), ` menuju ${SHADOW[shadow.rank].name}`), meter(() => shadow.trust / 100, 'Kepercayaan gerombolan')],
        h('p', {}, 'Buron: ', live(() => `${Math.round(shadow.wanted)}%`)), meter(() => shadow.wanted / 100, 'Buron')),
      h('section', {}, h('h3', {}, 'Malam ini'),
        segmented('Malam ini', { tugas: 'Bertugas', sembunyi: 'Sembunyi', libur: 'Libur' }, shadow.night ?? 'libur', (n) => act('setNight', { night: n === 'libur' ? null : n })),
        h('p', {}, shadow.night === 'tugas' ? [`${task.job}. Peluang berhasil `, live(() => percent(S.nightChance(state))), `, hasil ${top ? 'mengikuti kekuatan gerombolan' : `${task.pay[0]}-${task.pay[1]} kepeng`}, denda ${task.fine}.`]
          : shadow.night ? 'Bersembunyi di rawa menurunkan buron banyak.' : 'Anda tidur di rumah. Buron turun perlahan.'),
        h('p', { class: 'muted' }, 'Anda berangkat sendiri pukul 17.00 dan hasilnya diputuskan pukul 20.30. Pilihan ini diulang setiap malam.'),
        shadow.rank >= 3 && [h('h4', {}, 'Sasaran'), segmented('Sasaran', { siapa: 'Siapa saja', ...Object.fromEntries(Object.entries(RIVALS).map(([id, r]) => [id, r.name.replace('Wangsa ', '')])) }, shadow.target ?? 'siapa', (id) => act('setTarget', { rival: id === 'siapa' ? null : id })),
          h('p', { class: 'muted' }, 'Wangsa yang jadi sasaran ikut merugi. Hubungan memburuk, terutama kalau Anda tertangkap.')],
        shadow.last && h('p', { class: shadow.last.good ? 'up' : 'down' }, shadow.last.text)),
      h('div', { class: 'actions' },
        shadow.wanted >= 10 && h('button', { onclick: () => act('bribe') }, `Suap penjaga · ${num(S.bribeCost(state))}`),
        h('button', { onclick: () => act('leaveGang') }, 'Keluar')),
      h('section', {}, h('h3', {}, 'Jenjang'), h('ul', { class: 'rows' }, SHADOW.map((t, i) => h('li', {}, h('span', {}, `${i + 1}. ${t.name}`, h('small', {}, t.job)), h('span', { class: 'muted' }, i + 1 < shadow.rank ? 'Terlewati' : i + 1 === shadow.rank ? 'Sekarang' : ''))))),
      h('p', { class: 'muted' }, top ? 'Usaha Anda tidak lagi diganggu gerombolan.' : 'Usaha anggota lebih jarang dirampok. Usaha Kepala Gerombolan tidak diganggu sama sekali.'));
    }
    return [...nodes, h('div', { class: 'actions' }, goTo(PLACES.rawa.node))];
  }

  function shopPanel(b) {
    const { state } = app, next = b.level < SLOTS.length;
    const where = () => { const { trip } = b.porter; return !trip ? 'Kuli menunggu di tempat.' : trip.back ? 'Kuli sedang pulang.' : trip.kind === 'pasar' ? 'Kuli menuju pasar.' : 'Kuli mengambil bahan dari usaha Anda yang lain.'; };
    return [heading(S.shopName(b), `${FIELDS[b.field].name} · milik Anda · tingkat ${b.level}`),
      h('div', { class: 'actions' }, goTo(b.node), h('span', { class: 'muted' }, live(() => `Hari ini ${b.good} baik, ${b.bad} cacat`))),
      state.money < 60 && h('p', { class: 'down' }, 'Kas hampir habis, jadi bahan tidak terbeli. Bekerja pada orang lain lewat Karier akan menambah modal.'),
      offer(b),
      b.field === 'dagang' && voyageSection(b),
      b.field === 'jaga' && trustSection(b),
      b.field === 'kuliner' && h('section', {}, h('h3', {}, 'Harga jual'),
        segmented('Harga jual', { murah: 'Murah', wajar: 'Wajar', mahal: 'Mahal' }, b.price, (level) => act('setPrice', { id: b.id, level })),
        h('p', {}, live(() => `Hari ini ${b.served} tamu dilayani${b.missed ? `, ${b.missed} pulang karena menu habis` : ''}.`))),
      managerSection(b),
      ...TIERS.slice(0, CRAFT_TIERS).map((_, i) => slotSection(b, i + 1)),
      h('section', {}, h('h3', {}, 'Gudang dan kuli angkut'), h('p', { class: 'now' }, live(where)),
        h('p', { class: 'muted' }, live(() => `Terisi ${num(S.stored(b))}/${S.capOf(b)}. Kuli membeli bahan yang kurang dan menjual kelebihan. Centang Tahan supaya tidak dijual.`)),
        h('table', {}, h('thead', {}, h('tr', {}, ['Barang', 'Stok', 'Harga', 'Tahan'].map((t) => h('th', {}, t)))),
          h('tbody', {}, [...new Set([...S.goodsOf(b.field), ...b.hoard])].map((g) => h('tr', {}, h('th', { scope: 'row' }, GOODS[g].name), h('td', {}, live(() => num(b.stock[g] ?? 0))),
            h('td', {}, GOODS[g].meal ? 'di warung' : GOODS[g].export ? 'lewat kapal' : GOODS[g].inner ? 'dipakai sendiri' : live(() => price1(price(state, g)))),
            h('td', {}, MARKET_GOODS.includes(g) && h('input', { type: 'checkbox', checked: b.hold.includes(g), 'aria-label': `Tahan ${GOODS[g].name}`, onchange: () => S.command(state, 'toggleHold', { id: b.id, good: g }) }))))))),
      guardSection(b),
      b.field === 'dagang' && h('section', {}, hoardSection(b)),
      next && h('section', {}, h('h3', {}, `Tingkatkan menjadi ${FIELDS[b.field].shops[1]}`), h('p', {}, 'Tempat kerja bertambah, gudang dua kali lebih besar, dan kerja sedikit lebih cepat.'),
        h('button', { class: 'primary', onclick: () => act('upgrade', { id: b.id }) }, `Tingkatkan · ${num(S.shopCost(state, b.field, 2))} kepeng`))];
  }

  function placePanel(id) {
    const { state } = app, place = PLACES[id];
    const go = h('div', { class: 'actions' }, goTo(place.node));
    if (id === 'rawa') return shadowPanel();
    if (id === 'pasar') {
      return [heading(place.name, 'Harga berubah mengikuti stok'), go,
        h('p', {}, 'Berada di pasar perlahan menaikkan nama baik. Tutur yang tinggi mempercepatnya.'),
        h('table', {}, h('thead', {}, h('tr', {}, ['Barang', 'Harga', 'Biasa', 'Stok'].map((t) => h('th', {}, t)))),
          h('tbody', {}, MARKET_GOODS.map((g) => {
            const cell = live(() => price1(price(state, g)), 'td');
            lives.push(() => { const r = price(state, g) / GOODS[g].base; cell.className = r > 1.08 ? 'up' : r < 0.92 ? 'down' : ''; });
            return h('tr', {}, h('th', { scope: 'row' }, GOODS[g].name), cell, h('td', {}, price1(GOODS[g].base)), h('td', {}, live(() => num(state.market[g]))));
          }))),
        h('p', { class: 'muted' }, `Biaya lapak ${price1(fee(state) * 100)}% pada setiap jual dan beli.`)];
    }
    const about = {
      dermaga: 'Kapal dari bandar lain berlabuh di sini. Kuli Angkut memborong garam, lada, dan pala langsung dari kapal. Berdirilah di dermaga di luar jam kerja untuk memikul muatan dan mendapat sedikit kepeng.',
      balai: 'Tempat derajat dan jabatan kota diputuskan. Dibuka pada tahap berikutnya.',
      tambang: 'Buruh pandai besi menggali bijih besi dan mencari batu pamor di sini.',
      hutan: 'Buruh dapur mencari kayu bakar di sini.',
      lereng: 'Buruh jamu mengumpulkan kunyit, kencur, madu, dan akar wangi di sini.',
    }[id];
    return [heading(place.name, 'Bandar Tirtawangi'), h('p', {}, about), go];
  }

  function renderPanel() {
    const { state, selected } = app;
    const shop = state.shops.find((q) => q.lot === selected), { player } = state;
    const key = JSON.stringify([selected, tab, state.round, player.shadow.target, selected === 'karier' && [state.rivals, state.plotted], player.job, player.focus, state.difficulty, player.shadow.rank, player.shadow.night, player.shadow.last?.text, selected === 'rawa' && Math.round(player.shadow.wanted), Object.values(player.know).map(S.reached), hiring,
      shop && [shop.duty, shop.reserve, shop.level, shop.price, shop.swapped, shop.route, shop.hoard, shop.guards, shop.ships.length, state.orders.find((o) => o.shop === shop.id)?.taken, state.money < 60, state.people.filter((p) => p.job?.shop === shop.id).map((p) => [p.id, p.job.tier, p.exp >= 100])]]);
    if (key === signature) return;
    const same = signature && JSON.parse(signature)[0] === selected, scroll = panel.scrollTop;
    signature = key;
    lives = [];
    panel.hidden = !selected;
    panel.replaceChildren(...(!selected ? [] : selected === 'karier' ? mainPanel() : shop ? (shop.owner ? employerPanel(shop) : shopPanel(shop)) : selected in LOTS ? lotPanel(selected) : placePanel(selected)).filter(Boolean));
    panel.scrollTop = same ? scroll : 0;
  }

  // ---------- Bilah atas, tujuan, catatan ----------
  const GOALS = [
    ['Lamar pekerjaan pertama lewat Karier', (s) => s.done.kerja],
    ['Penuhi keahlian Buruh', (s) => (s.done.penuh ?? 0) >= 1],
    ['Naik jenjang sampai Juru', (s) => (s.done.jenjang ?? 0) >= 3],
    ['Beli usaha pertama Anda', (s) => s.done.usaha],
    ['Rekrut seorang pekerja', (s) => s.done.rekrut],
    ['Raih laba usaha dalam satu ronde', (s) => s.done.untung],
    ['Serahkan usaha kepada Pengelola', (s) => s.done.pengelola],
    ['Lampaui kekayaan satu wangsa saingan', (s) => s.done.saingan],
  ];
  let goalKey = '', logKey = '';
  const activity = (s) => {
    if (isMoving(s.player)) return 'Berjalan';
    if (S.playerWorking(s)) return tierName(S.shopById(s, s.player.job.shop).field, s.player.job.tier);
    if (s.player.shadow.rank && s.player.shadow.night && s.minute >= S.WORK_END) return s.minute < S.NIGHT_WORK ? 'Menunggu gelap' : 'Menghindari penjaga';
    if (s.player.node === PLACES.dermaga.node) return 'Memikul muatan';
    return s.player.node === PLACES.pasar.node ? 'Bergaul' : 'Senggang';
  };
  const text = (id, v) => { const el = $(id); if (el.textContent !== v) el.textContent = v; };

  function refresh() {
    const s = app.state;
    text('wangsa', `Wangsa ${s.player.wangsa}`);
    text('person', `${s.player.name}, ${S.ageOf(s)} tahun · ${activity(s)}`);
    text('money', num(s.money));
    $('money').classList.toggle('debt', s.money < 0);
    text('fame', num(s.fame));
    text('date', `Ronde ${s.round} · ${S.seasonOf(s)} ${S.yearOf(s)}`);
    text('clock', clock(s.minute));
    text('news', NEWS[s.news].text);
    for (const btn of document.querySelectorAll('#speed button')) btn.setAttribute('aria-pressed', String(Number(btn.dataset.speed) === app.speed));
    const done = GOALS.map(([, test]) => Boolean(test(s))), gk = done.join();
    if (gk !== goalKey) {
      goalKey = gk;
      $('goals').hidden = done.every(Boolean);
      $('goal-list').replaceChildren(...GOALS.filter((_, i) => !done[i]).slice(0, 4).map(([label]) => h('li', {}, label)));
    }
    const lk = `${s.round}:${s.log[0]?.minute}:${s.log.length}:${s.log[0]?.text}`;
    if (lk !== logKey) {
      logKey = lk;
      $('log-list').replaceChildren(...s.log.slice(0, 12).map((l) => h('li', {}, h('time', {}, clock(l.minute)), l.text)));
    }
    renderPanel();
    for (const f of lives) f();
  }

  // ---------- Dialog ----------
  const dialog = $('dialog');
  dialog.addEventListener('cancel', (e) => e.preventDefault());
  const show = (...nodes) => { dialog.replaceChildren(...nodes.flat().filter(Boolean)); if (!dialog.open) dialog.showModal(); dialog.scrollTop = 0; };
  const close = () => dialog.close();

  function chart(history) {
    const NS = 'http://www.w3.org/2000/svg', data = history.slice(-12), W = 320, H = 84;
    const top = Math.max(1, ...data.map((d) => d.profit)), low = Math.min(0, ...data.map((d) => d.profit)), y = (v) => 4 + ((top - v) / (top - low)) * (H - 8);
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `Laba tiap ronde: ${data.map((d) => `ronde ${d.round} ${signed(d.profit)}`).join(', ')}`);
    const add = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); svg.append(e); };
    data.forEach((d, i) => add('rect', { x: i * (W / 12) + 3, width: W / 12 - 6, y: Math.min(y(0), y(d.profit)), height: Math.max(1.5, Math.abs(y(d.profit) - y(0))), class: d.profit < 0 ? 'loss' : 'gain' }));
    add('line', { x1: 0, x2: W, y1: y(0), y2: y(0) });
    return h('figure', {}, h('figcaption', {}, 'Laba tiap ronde'), svg);
  }

  function report(r, onNext) {
    const l = r.ledger, row = (name, v) => v !== 0 && h('tr', {}, h('th', { scope: 'row' }, name), h('td', {}, signed(v)));
    const spoiled = Object.entries(r.spoiled).map(([g, n]) => `${n} ${GOODS[g].name.toLowerCase()}`).join(', ');
    const five = r.round === 5 && !r.over;
    show(h('h2', {}, r.over ? 'Usaha Anda bangkrut' : five ? 'Lima ronde pertama' : `Ronde ${r.round} selesai`),
      r.over ? h('p', {}, `Utang melewati ${num(-S.difficultyOf(app.state).debt)} kepeng dan para penagih menyita semua usaha.`)
        : five ? h('p', {}, `Lebih dari dua tahun telah berlalu. Kekayaan Wangsa ${app.state.player.wangsa} kini ${num(r.worth)} kepeng.`) : null,
      h('table', { class: 'ledger' }, h('tbody', {}, row('Upah Anda', l.gaji), row('Memikul muatan', l.sampingan), row('Penjualan warung', l.warung), row('Penjualan di pasar', l.pasar), row('Kontrak dan pelayaran', l.dagang), row('Pesanan borongan', l.pesanan), row('Kerja gelap', l.gelap), row('Barang cacat', l.loak), row('Lain-lain', l.lain), row('Belanja bahan', -l.bahan), row('Upah pekerja', -l.upah), row('Pesangon', -l.pesangon), row('Pengawal', -l.kawal), row('Pajak', -l.pajak), row('Biaya hidup', -l.hidup)),
        h('tfoot', {}, h('tr', {}, h('th', { scope: 'row' }, r.profit < 0 ? 'Rugi' : 'Laba'), h('td', { class: r.profit < 0 ? 'down' : 'up' }, signed(r.profit))))),
      l.bangunan > 0 && h('p', { class: 'muted' }, `Di luar itu, ${num(l.bangunan)} kepeng dipakai untuk bangunan.`),
      r.good + r.bad > 0 && h('p', {}, `Hasil kerja: ${r.good} barang baik, ${r.bad} cacat.`),
      r.night && h('p', { class: r.night.good ? 'up' : 'down' }, `Semalam: ${r.night.text}`),
      r.notes.map((n) => h('p', { class: 'down' }, n)),
      r.served + r.missed > 0 && h('p', {}, `${r.served} tamu dilayani${r.missed ? `, ${r.missed} pulang karena menu habis` : ''}.`),
      spoiled && h('p', {}, `Basi semalam: ${spoiled}.`),
      r.quit.length > 0 && h('p', { class: 'down' }, `Utang membuat pekerja resah. Bekerja pada orang lain bisa menambah modal. Yang pergi: ${r.quit.join(', ')}.`),
      r.desk?.length > 0 && h('div', { class: 'stack' }, h('h3', {}, 'Kerja Pengelola'), r.desk.map((d) => h('p', {}, `${d.shop}. ${d.text}`))),
      r.rivals?.length > 0 && h('div', { class: 'stack' }, h('h3', {}, 'Kabar wangsa'), r.rivals.map((n) => h('p', { class: n.good === null ? '' : n.good ? 'up' : 'down' }, n.text))),
      app.state.history.length > 1 && chart(app.state.history),
      !r.over && S.ownShops(app.state).filter((b) => S.orderOf(app.state, b) && !S.orderOf(app.state, b).taken).map(offer),
      r.news && h('p', { class: 'muted' }, `Kabar pagi: ${r.news}`),
      h('button', { class: 'primary', autofocus: true, onclick: () => { close(); onNext(); } }, r.over ? 'Mulai wangsa baru' : 'Mulai ronde berikutnya'));
  }

  function event(onDone) {
    const e = EVENTS[app.state.event];
    show(h('h2', {}, 'Di tempat kerja'), h('p', {}, e.text), h('div', { class: 'stack' }, e.options.map((o, i) => h('button', { onclick: () => {
      const result = S.command(app.state, 'answer', { option: i });
      if (!result.ok) { toast(result.reason); return; }
      close();
      toast(result.text);
      onDone();
    } }, o.label))));
  }

  /** Pilihan Mudah/Sedang/Sulit dengan penjelasan di bawahnya. */
  function difficultyPicker(current, onPick) {
    const about = h('p', { class: 'muted', 'aria-live': 'polite' }, DIFFICULTY[current].about);
    const buttons = Object.entries(DIFFICULTY).map(([level, d]) => h('button', { type: 'button', 'aria-pressed': String(level === current), onclick: () => {
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === d.name)));
      about.textContent = d.about;
      onPick(level);
    } }, d.name));
    return h('div', { class: 'stack' }, h('h3', {}, 'Tingkat kesulitan'),
      h('div', { class: 'segmented', role: 'group', 'aria-label': 'Tingkat kesulitan' }, buttons), about);
  }

  function create(onStart, onContinue, onOldSave) {
    let difficulty = 'sedang';
    const purse = h('span', {}, num(DIFFICULTY[difficulty].money));
    const attrs = Object.fromEntries(S.ATTRS.map((a) => [a, 2]));
    const about = { raga: 'kumpulkan bahan, berjalan, dan memikul lebih cepat', cekatan: 'mengolah lebih cepat dengan sedikit cacat', nalar: 'keahlian naik lebih cepat', tutur: 'gaji lebih baik, pekerja lebih murah, nama baik', niaga: 'biaya lapak dan harga usaha lebih rendah' };
    const left = () => S.ATTR_POINTS + 3 - Object.values(attrs).reduce((x, y) => x + y, 0);
    const updates = [];
    const change = (a, d) => { if (attrs[a] + d < 1 || attrs[a] + d > 6 || (d > 0 && left() <= 0)) return; attrs[a] += d; updates.forEach((f) => f()); };
    const points = h('span');
    updates.push(() => { points.textContent = `${left()} poin tersisa`; });
    const rows = S.ATTRS.map((a) => {
      const value = h('output', { 'aria-live': 'polite' }), title = a[0].toUpperCase() + a.slice(1);
      const minus = h('button', { type: 'button', class: 'icon', 'aria-label': `Kurangi ${title}`, onclick: () => change(a, -1) }, '−');
      const plus = h('button', { type: 'button', class: 'icon', 'aria-label': `Tambah ${title}`, onclick: () => change(a, 1) }, '+');
      updates.push(() => { value.textContent = attrs[a]; minus.disabled = attrs[a] <= 1; plus.disabled = attrs[a] >= 6 || left() <= 0; });
      return h('li', {}, h('span', {}, title, h('small', {}, about[a])), h('div', { class: 'stepper' }, minus, value, plus));
    });
    updates.forEach((f) => f());
    const colours = ['Nila', 'Sogan', 'Merah', 'Hijau', 'Ungu', 'Kunyit'];
    const form = h('form', { onsubmit: (e) => {
      e.preventDefault();
      const f = new FormData(form);
      close();
      onStart({ name: f.get('name').trim() || 'Tirta', wangsa: f.get('wangsa').trim() || 'Segara', body: Number(f.get('body')), colour: Number(f.get('colour')), attrs, difficulty });
    } },
    h('div', { class: 'fields' },
      h('label', {}, 'Nama', h('input', { name: 'name', value: 'Tirta', maxLength: 20, required: true, autocomplete: 'off' })),
      h('label', {}, 'Nama wangsa', h('input', { name: 'wangsa', value: 'Segara', maxLength: 20, required: true, autocomplete: 'off' })),
      h('label', {}, 'Tokoh', h('select', { name: 'body' }, h('option', { value: 1 }, 'Perempuan'), h('option', { value: 0 }, 'Laki-laki'))),
      h('label', {}, 'Warna kain', h('select', { name: 'colour' }, colours.map((c, i) => h('option', { value: i }, c))))),
    difficultyPicker(difficulty, (level) => { difficulty = level; purse.textContent = num(DIFFICULTY[level].money); }),
    h('h3', {}, 'Bakat ', points), h('ul', { class: 'rows' }, rows),
    h('button', { class: onContinue ? '' : 'primary' }, onContinue ? 'Mulai wangsa baru' : 'Mulai'));
    show(h('h1', {}, 'Wangsa Bandar'),
      h('p', {}, 'Bandar Tirtawangi, pesisir utara Jawa, 1450. Anda berusia 16 tahun, menumpang di rumah kerabat, dan hanya punya ', purse, ' kepeng. Mulailah sebagai buruh, kuasai sebuah bidang, lalu miliki usaha sendiri.'),
      onContinue && h('button', { class: 'primary', onclick: () => { close(); onContinue(); } }, 'Lanjutkan permainan'),
      onOldSave && h('p', {}, 'Aturan main berubah: kini Anda memulai karier dari bawah, jadi simpanan lama tidak bisa dilanjutkan. ', h('button', { class: 'small', onclick: onOldSave }, 'Unduh simpanan lama')),
      app.installButton(),
      form, h('p', { class: 'muted' }, 'Kota dan tokohnya rekaan. Permainan tersimpan di peramban ini saja.'));
  }

  function menu(actions) {
    show(h('h2', {}, 'Setelan'),
      h('div', { class: 'stack' },
        h('button', { class: 'primary', onclick: () => { close(); actions.resume(); } }, 'Kembali bermain'),
        h('button', { onclick: actions.save }, 'Simpan sekarang'),
        h('button', { onclick: actions.exportFile }, 'Unduh berkas simpanan'),
        h('button', { onclick: actions.importFile }, 'Buka berkas simpanan'),
        h('button', { onclick: actions.restart }, 'Wangsa baru')),
      difficultyPicker(app.state.difficulty, (level) => act('setDifficulty', { level })),
      app.installButton(),
      h('h3', {}, 'Cara bermain'),
      h('ul', { class: 'help' },
        h('li', {}, 'Lamar pekerjaan lewat Karier. Tokoh Anda berangkat kerja sendiri setiap pagi dan pulang pukul 17.00.'),
        h('li', {}, 'Klik tanah untuk berjalan. Klik label atau bangunan untuk melihat dan mengatur usaha.'),
        h('li', {}, 'Geser untuk memindah kamera, klik kanan atau dua jari untuk memutar, gulir untuk mendekat.'),
        h('li', {}, 'Papan ketik: WASD kamera, spasi jeda, 1 sampai 3 kecepatan, F ke tokoh Anda, K karier, L lewati hari.'),
        h('li', {}, 'Di luar jam kerja, berdiri di dermaga memberi uang dan berdiri di pasar menaikkan nama baik. Pilihan malam Anda diulang setiap hari.')));
  }

  let toastTimer;
  function toast(message) {
    $('toast').textContent = message;
    $('toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3200);
  }

  return { refresh, report, event, create, menu, toast, close, isBusy: () => dialog.open, invalidate: () => { signature = null; goalKey = logKey = ''; } };
}
