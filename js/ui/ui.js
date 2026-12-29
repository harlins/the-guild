// Panel DOM. Struktur digambar ulang saat berubah; angka hidup diperbarui lewat `live`.
import { BUILDINGS, DIFFICULTY, GOODS, MARKET_GOODS, NEWS, RECIPES } from '../data/goods.js';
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

  function lotPanel(id) {
    const lot = LOTS[id], cost = S.costOf(app.state, lot.kind, 1), def = BUILDINGS[lot.kind].levels[0];
    const about = lot.kind === 'sawah' ? 'Menghasilkan padi, beras, dan jahe untuk dijual atau dipasok ke warung.'
      : 'Memasak dan melayani warga yang lapar. Ramai pada pagi, siang, dan sore.';
    return [heading(lot.name, 'Kavling kosong'), h('p', {}, about),
      h('p', { class: 'muted' }, `${def.slots} tempat kerja · gudang ${def.cap} · termasuk satu kuli angkut (${S.PORTER_WAGE} kepeng/ronde)`),
      h('button', { class: 'primary', onclick: () => act('build', { lot: id }) }, `Bangun ${def.name.toLowerCase()} · ${num(cost)} kepeng`)];
  }

  function workers(b) {
    const { state } = app, team = S.workersOf(state, b), slots = S.levelOf(b).slots;
    const rows = team.map((p) => h('li', {}, h('span', {}, p.name, h('small', {}, `keahlian ${price1(p.skill)} · ${S.wageOf(state, p)} kepeng/ronde`)),
      h('button', { class: 'small', onclick: () => act('fire', { person: p.id }) }, 'Berhentikan')));
    const offers = team.length < slots ? S.candidates(state).map((p) => h('li', {},
      h('span', {}, p.name, h('small', {}, `keahlian ${price1(p.skill)} · ${S.wageOf(state, p)} kepeng/ronde`)),
      h('button', { class: 'small', onclick: () => act('hire', { id: b.id, person: p.id }) }, 'Pekerjakan'))) : [];
    return h('section', {}, h('h3', {}, `Pekerja ${team.length}/${slots}`),
      team.length ? h('ul', { class: 'rows' }, rows) : h('p', { class: 'muted' }, 'Belum ada. Tanpa pekerja, usaha hanya jalan saat Anda di sini.'),
      offers.length > 0 && h('details', { open: team.length === 0 }, h('summary', {}, 'Pelamar hari ini'), h('ul', { class: 'rows' }, offers)));
  }

  const numberInput = (label, value, onSet) => h('input', {
    type: 'number', min: 0, max: 99, value, 'aria-label': label, inputMode: 'numeric',
    onchange: (e) => { onSet(e.target.value); },
  });
  const set = (type, args) => S.command(app.state, type, args);

  function production(b) {
    return h('section', {}, h('h3', {}, 'Produksi'),
      h('p', { class: 'now' }, live(() => (b.work ? RECIPES[b.work.recipe].name : S.isOpen(app.state, b) ? 'Menunggu bahan atau gudang penuh' : 'Tidak ada yang bekerja'))),
      meter(() => (b.work ? b.work.done / RECIPES[b.work.recipe].labour : 0), 'Kemajuan produksi'),
      h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Urutan'), h('th', {}, 'Stok'), h('th', {}, 'Batas'), h('th', {}))),
        h('tbody', {}, b.order.map((r, i) => {
          const recipe = RECIPES[r], [good, qty] = Object.entries(recipe.out)[0];
          const needs = Object.entries(recipe.in).map(([g, n]) => `${n} ${GOODS[g].name.toLowerCase()}`).join(' + ') || 'tanpa bahan';
          return h('tr', {}, h('th', { scope: 'row' }, recipe.name, h('small', {}, `${needs} → ${qty}`)),
            h('td', {}, live(() => num(b.stock[good] ?? 0))),
            h('td', {}, numberInput(`Batas stok ${GOODS[good].name}`, b.limit[r], (value) => set('setLimit', { id: b.id, recipe: r, value }))),
            h('td', {}, i > 0 && h('button', { class: 'icon', 'aria-label': `Dahulukan ${recipe.name}`, title: 'Dahulukan', onclick: () => act('prioritise', { id: b.id, recipe: r }) }, '↑')));
        }))));
  }

  function rules(b) {
    const toggle = (g, key) => h('input', { type: 'checkbox', checked: b.rules[g][key], 'aria-label': `${key === 'buy' ? 'Beli' : 'Jual'} ${GOODS[g].name} otomatis`, onchange: (e) => set('setRule', { id: b.id, good: g, key, value: e.target.checked }) });
    const input = (g, key, label) => numberInput(`${label} ${GOODS[g].name}`, b.rules[g][key], (value) => set('setRule', { id: b.id, good: g, key, value }));
    const table = (list, first, cols) => h('table', {},
      h('thead', {}, h('tr', {}, [first, 'Stok', 'Pasar', ...cols.map((c) => c[1])].map((t) => h('th', {}, t)))),
      h('tbody', {}, list.map((g) => h('tr', {}, h('th', { scope: 'row' }, h('label', {}, toggle(g, cols[0][2]), GOODS[g].name)),
        h('td', {}, live(() => num(b.stock[g] ?? 0))), h('td', {}, live(() => price1(price(app.state, g)))),
        cols.map(([key, label]) => h('td', {}, input(g, key, label)))))));
    const where = () => { const { trip } = b.porter; return !trip ? 'Kuli menunggu di tempat.' : trip.back ? 'Kuli sedang pulang.' : trip.kind === 'pasar' ? 'Kuli menuju pasar.' : 'Kuli mengambil bahan dari usaha Anda.'; };
    return h('section', {}, h('h3', {}, 'Kuli angkut'), h('p', { class: 'now' }, live(where)),
      b.type === 'sawah'
        ? [table(S.outputsOf(b), 'Jual', [['keep', 'Sisakan', 'sell'], ['min', 'Harga min.', 'sell']]),
          h('button', { onclick: () => { act('sellNow', { id: b.id }); toast('Kuli akan berangkat begitu siap, walau muatan sedikit.'); } }, 'Jual sekarang')]
        : table(S.inputsOf(b), 'Beli', [['target', 'Jaga stok', 'buy'], ['max', 'Harga maks.', 'buy']]),
      h('p', { class: 'muted' }, b.type === 'sawah' ? 'Harga min. 0 berarti jual berapa pun.' : 'Bahan dari usaha sendiri diambil lebih dulu. Harga maks. 0 berarti tanpa batas.'));
  }

  function buildingPanel(b) {
    const { state } = app, lvl = S.levelOf(b), next = BUILDINGS[b.type].levels[b.level];
    const here = () => S.playerAt(state, b.node);
    return [heading(lvl.name, `${LOTS[b.lot].name} · tingkat ${b.level}`),
      h('div', { class: 'actions' },
        h('button', { onclick: () => act('walk', { node: b.node }) }, 'Pergi ke sini'),
        live(() => (here() ? (b.type === 'warung' ? 'Anda ikut memasak dan menyambut tamu' : 'Anda ikut bekerja') : `Gudang ${num(S.stored(b))}/${lvl.cap}`), 'span', { class: 'muted' })),
      b.type === 'warung' && h('section', {}, h('h3', {}, 'Harga jual'),
        h('div', { class: 'segmented', role: 'group', 'aria-label': 'Harga jual' }, Object.keys({ murah: 1, wajar: 1, mahal: 1 }).map((level) =>
          h('button', { 'aria-pressed': String(b.price === level), onclick: () => act('setPrice', { id: b.id, level }) }, level[0].toUpperCase() + level.slice(1)))),
        h('p', {}, live(() => `Hari ini ${b.served} tamu dilayani${b.missed ? `, ${b.missed} pulang karena menu habis` : ''}.`))),
      workers(b), production(b), rules(b),
      next && h('section', {}, h('h3', {}, `Tingkatkan menjadi ${next.name}`),
        h('p', {}, `${next.slots} tempat kerja, gudang ${next.cap}, pikulan ${next.carry}, kerja lebih cepat, dan resep ${b.type === 'sawah' ? 'gula aren' : 'wajik'}.`),
        h('button', { class: 'primary', onclick: () => act('upgrade', { id: b.id }) }, `Tingkatkan · ${num(S.costOf(state, b.type, b.level + 1))} kepeng`))];
  }

  function placePanel(id) {
    const { state } = app, place = PLACES[id];
    const go = h('div', { class: 'actions' }, h('button', { onclick: () => act('walk', { node: place.node }) }, 'Pergi ke sini'));
    if (id === 'pasar') {
      return [heading(place.name, 'Harga berubah mengikuti stok'), go,
        h('p', {}, 'Berada di pasar perlahan menaikkan nama baik. Tutur yang tinggi mempercepatnya.'),
        h('table', {}, h('thead', {}, h('tr', {}, ['Barang', 'Harga', 'Biasa', 'Stok'].map((t) => h('th', {}, t)))),
          h('tbody', {}, MARKET_GOODS.map((g) => {
            const cell = live(() => price1(price(state, g)), 'td');
            lives.push(() => { const r = price(state, g) / GOODS[g].base; cell.className = r > 1.08 ? 'up' : r < 0.92 ? 'down' : ''; });
            return h('tr', {}, h('th', { scope: 'row' }, GOODS[g].name), cell, h('td', {}, price1(GOODS[g].base)), h('td', {}, live(() => num(state.market[g]))));
          }))),
        h('p', { class: 'muted' }, `Biaya lapak ${Math.round(fee(state) * 100)}% pada setiap jual dan beli.`)];
    }
    const about = {
      dermaga: 'Kapal dari bandar lain berlabuh di sini. Perdagangan laut hadir pada tahap berikutnya.',
      balai: 'Tempat derajat dan jabatan kota diputuskan. Dibuka pada tahap berikutnya.',
      rival: 'Warung lama yang disukai warga. Harganya wajar dan menunya selalu ada, jadi tamu akan membandingkannya dengan warung Anda.',
    }[id];
    return [heading(place.name, 'Bandar Tirtawangi'), h('p', {}, about), go];
  }

  function renderPanel() {
    const { state, selected } = app;
    const own = state.buildings.find((b) => b.lot === selected);
    const key = JSON.stringify([selected, state.round, own && [own.level, own.price, own.order, S.workersOf(state, own).map((p) => p.id)]]);
    if (key === signature) return;
    const same = signature && JSON.parse(signature)[0] === selected, scroll = panel.scrollTop;
    signature = key;
    lives = [];
    panel.hidden = !selected;
    panel.replaceChildren(...(!selected ? [] : own ? buildingPanel(own) : selected in LOTS ? lotPanel(selected) : placePanel(selected)).filter(Boolean));
    panel.scrollTop = same ? scroll : 0;
  }

  // ---------- Bilah atas, tujuan, catatan ----------
  const GOALS = [
    ['Pekerjakan seseorang di sawah', (s) => s.people.some((p) => p.job)],
    ['Bangun warung di salah satu kavling', (s) => s.buildings.some((b) => b.type === 'warung')],
    ['Layani 25 tamu', (s) => (s.done.dilayani ?? 0) >= 25],
    ['Raih laba dalam satu ronde', (s) => s.done.untung],
    ['Tingkatkan satu usaha', (s) => s.done.naik],
  ];
  let goalKey = '', logKey = '';
  const activity = (s) => {
    if (isMoving(s.player)) return 'Berjalan';
    const b = s.buildings.find((q) => q.node === s.player.node);
    if (b) return b.type === 'warung' ? 'Menjaga warung' : 'Bekerja di sawah';
    return s.player.node === PLACES.pasar.node ? 'Bergaul di pasar' : 'Senggang';
  };
  const text = (id, v) => { const el = $(id); if (el.textContent !== v) el.textContent = v; };

  function refresh() {
    const s = app.state;
    text('wangsa', `Wangsa ${s.player.wangsa}`);
    text('person', `${s.player.name}, ${s.player.age} tahun · ${activity(s)}`);
    text('money', num(s.money));
    $('money').classList.toggle('debt', s.money < 0);
    text('fame', num(s.fame));
    text('date', `Ronde ${s.round} · ${S.yearOf(s)} M`);
    text('clock', clock(s.minute));
    text('news', NEWS[s.news].text);
    for (const btn of document.querySelectorAll('#speed button')) btn.setAttribute('aria-pressed', String(Number(btn.dataset.speed) === app.speed));
    const done = GOALS.map(([, test]) => Boolean(test(s))), gk = done.join();
    if (gk !== goalKey) {
      goalKey = gk;
      $('goals').hidden = done.every(Boolean);
      $('goal-list').replaceChildren(...GOALS.map(([label], i) => h('li', { class: done[i] ? 'done' : '' }, label, done[i] && h('span', { class: 'sr' }, ' (selesai)'))));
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
    const five = app.state.history.length === 5 && !r.over;
    show(h('h2', {}, r.over ? 'Usaha Anda bangkrut' : five ? 'Lima ronde pertama' : `Ronde ${r.round} selesai`),
      r.over ? h('p', {}, `Utang melewati ${num(-S.difficultyOf(app.state).debt)} kepeng dan para penagih menyita semua usaha.`)
        : five ? h('p', {}, `Sepuluh tahun telah berlalu. Kekayaan Wangsa ${app.state.player.wangsa} kini ${num(r.worth)} kepeng, termasuk bangunan dan stok.`) : null,
      h('table', { class: 'ledger' }, h('tbody', {}, row('Penjualan warung', l.warung), row('Penjualan di pasar', l.pasar), row('Belanja bahan', -l.bahan), row('Upah', -l.upah), row('Pesangon', -l.pesangon), row('Pajak', -l.pajak)),
        h('tfoot', {}, h('tr', {}, h('th', { scope: 'row' }, r.profit < 0 ? 'Rugi' : 'Laba'), h('td', { class: r.profit < 0 ? 'down' : 'up' }, signed(r.profit))))),
      l.bangunan > 0 && h('p', { class: 'muted' }, `Di luar itu, ${num(l.bangunan)} kepeng dipakai untuk bangunan.`),
      r.served + r.missed > 0 && h('p', {}, `${r.served} tamu dilayani${r.missed ? `, ${r.missed} pulang karena menu habis` : ''}.`),
      spoiled && h('p', {}, `Basi semalam: ${spoiled}. Turunkan batas stok bila terlalu banyak.`),
      r.quit.length > 0 && h('p', { class: 'down' }, `Utang membuat pekerja resah. Yang pergi: ${r.quit.join(', ')}.`),
      app.state.history.length > 1 && chart(app.state.history),
      r.news && h('p', { class: 'muted' }, `Kabar pagi: ${r.news}`),
      h('button', { class: 'primary', autofocus: true, onclick: () => { close(); onNext(); } }, r.over ? 'Mulai wangsa baru' : 'Mulai ronde berikutnya'));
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

  function create(onStart, onContinue) {
    let difficulty = 'sedang';
    const purse = h('span', {}, num(DIFFICULTY[difficulty].money));
    const attrs = Object.fromEntries(S.ATTRS.map((a) => [a, 2]));
    const about = { raga: 'berjalan lebih cepat', cekatan: 'bekerja lebih cepat sendiri', nalar: 'bangunan lebih murah', tutur: 'tamu, upah, dan nama baik', niaga: 'biaya lapak lebih rendah' };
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
      h('p', {}, 'Bandar Tirtawangi, pesisir utara Jawa, 1450. Anda mewarisi sepetak sawah dan ', purse, ' kepeng. Bangun nama keluarga Anda dari sana.'),
      onContinue && h('button', { class: 'primary', onclick: () => { close(); onContinue(); } }, 'Lanjutkan permainan'),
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
        h('li', {}, 'Klik tanah untuk berjalan. Klik label atau bangunan untuk mengatur usaha.'),
        h('li', {}, 'Geser untuk memindah kamera, klik kanan atau dua jari untuk memutar, gulir untuk mendekat.'),
        h('li', {}, 'Papan ketik: WASD kamera, spasi jeda, 1 sampai 3 kecepatan, F ke tokoh Anda.'),
        h('li', {}, 'Tempat Anda berdiri berpengaruh: sawah dan warung lebih produktif, pasar menaikkan nama baik. Tiap pagi tokoh Anda kembali ke tempat terakhirnya.')));
  }

  let toastTimer;
  function toast(message) {
    $('toast').textContent = message;
    $('toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3200);
  }

  return { refresh, report, create, menu, toast, close, isBusy: () => dialog.open, invalidate: () => { signature = null; goalKey = logKey = ''; } };
}
