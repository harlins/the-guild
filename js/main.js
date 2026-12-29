import { createWorld } from './world/world.js';
import { createUI } from './ui/ui.js';
import { $ } from './ui/dom.js';
import { WORK_END, command, newGame, tick } from './sim/sim.js';
import * as store from './save/store.js';
import { setupPwa } from './pwa.js';

const MINUTES_PER_SECOND = 1.8; // satu ronde 05.00-23.00 = 10 menit pada 1x
const app = {
  state: newGame(), speed: 0, resume: 1, selected: null,
  select(id) { app.selected = id; ui.refresh(); },
  /** Mempercepat waktu sampai jam pulang, atau sampai akhir hari bila sudah lewat. */
  skip(wholeDay = false) { app.skipTo = !wholeDay && app.state.minute < WORK_END ? WORK_END : Infinity; if (!app.speed) setSpeed(app.resume); },
};
const ui = createUI(app);

let world;
try {
  world = createWorld($('scene'), $('labels'), {
    onLot: (id) => app.select(id),
    onPlace: (id) => app.select(id),
    onWalk: (node) => { if (!ui.isBusy()) command(app.state, 'walk', { node }); },
  });
} catch (error) {
  console.error(error);
  $('fatal').hidden = false;
  throw error;
}

function setSpeed(n) {
  if (n > 0) app.resume = n;
  app.speed = n;
  ui.refresh();
}
async function save(quiet) {
  try { await store.save(app.state); if (!quiet) ui.toast('Permainan tersimpan.'); } catch (error) {
    console.error(error);
    ui.toast('Gagal menyimpan. Unduh berkas simpanan lewat Setelan sebagai cadangan.');
  }
}
function start(state) {
  app.state = state;
  app.selected = state.player.job ? null : 'karier';
  app.skipTo = 0;
  extra = 0;
  ui.invalidate();
  setSpeed(1);
}
function newWangsa(options) {
  start(newGame({ ...options, seed: crypto.getRandomValues(new Uint32Array(1))[0] }));
  save(true);
}
function download(text, name) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function openMenu() {
  if (ui.isBusy()) return;
  const speed = app.speed;
  setSpeed(0);
  ui.menu({
    resume: () => setSpeed(speed),
    save: () => save(false),
    exportFile() {
      download(JSON.stringify(app.state), `wangsa-bandar-ronde-${app.state.round}.json`);
    },
    importFile: () => $('file').click(),
    restart: () => ui.create(newWangsa, () => setSpeed(speed)),
  });
}
const pwa = setupPwa({ beforeUpdate: () => (app.started ? save(true) : null) });
app.installButton = pwa.installButton;
$('file').addEventListener('change', async (e) => {
  const [file] = e.target.files;
  e.target.value = '';
  if (!file) return;
  try {
    if (file.size > 2e6) throw new Error('Berkas terlalu besar.');
    const state = store.parse(await file.text());
    ui.close();
    start(state);
    save(true);
  } catch (error) { ui.toast(error.message); }
});

$('speed').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setSpeed(Number(b.dataset.speed)); });
$('menu').addEventListener('click', openMenu);
$('skip').addEventListener('click', () => { if (!ui.isBusy()) app.skip(true); });
$('career').addEventListener('click', () => app.select(app.selected === 'karier' ? null : 'karier'));
$('me').addEventListener('click', () => world.focusPlayer());
addEventListener('keydown', (e) => {
  if (ui.isBusy() || e.ctrlKey || e.metaKey || e.target.closest('input, select')) return;
  if (e.key === ' ' && !e.target.closest('button, summary')) { e.preventDefault(); setSpeed(app.speed ? 0 : app.resume); }
  else if (['1', '2', '3'].includes(e.key)) setSpeed([1, 2, 4][e.key - 1]);
  else if (e.key.toLowerCase() === 'f') world.focusPlayer();
  else if (e.key.toLowerCase() === 'l') app.skip(true);
  else if (e.key.toLowerCase() === 'k') app.select(app.selected === 'karier' ? null : 'karier');
  else if (e.key === 'Escape') { if (app.selected) app.select(null); else openMenu(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && app.started) save(true); });

function endRound(report) {
  const speed = app.speed;
  app.skipTo = 0;
  setSpeed(0);
  if (!report.over) save(true);
  ui.report(report, () => { if (report.over) ui.create(newWangsa); else setSpeed(speed); });
}

let last = performance.now(), extra = 0, uiTimer = 0;
function askEvent() {
  const speed = app.speed;
  setSpeed(0);
  ui.event(() => setSpeed(speed || app.resume));
}
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (app.skipTo && app.state.minute >= app.skipTo) app.skipTo = 0;
  extra += app.skipTo && app.speed ? 14 : dt * app.speed * MINUTES_PER_SECOND;
  while (extra >= 1 && app.speed) {
    extra -= 1;
    const report = tick(app.state);
    if (report) { extra = 0; endRound(report); } else if (app.state.event !== null) extra = 0;
    if (app.state.minute === app.skipTo) { app.skipTo = 0; extra = 0; }
    if (app.state.event !== null) break;
  }
  if (app.state.event !== null && app.started && !ui.isBusy()) askEvent();
  world.render(app.state, extra, dt, app.selected);
  uiTimer += dt;
  if (uiTimer > 0.2) { uiTimer = 0; ui.refresh(); }
  requestAnimationFrame(frame);
}

let saved = null, old = null;
try { saved = await store.load(); old = await store.loadOld(); } catch (error) { console.error(error); ui.toast('Simpanan lama tidak bisa dibuka.'); }
if (saved?.over) saved = null;
const begin = (fn) => (arg) => { app.started = true; navigator.storage?.persist?.().catch(() => {}); fn(arg); };
ui.create(begin(newWangsa), saved && begin(() => start(saved)), !saved && old && (() => download(old, 'wangsa-bandar-versi-lama.json')));
document.body.classList.add('ready');
requestAnimationFrame(frame);
if (new URLSearchParams(location.search).has('uji')) window.uji = { app, world, ui, tick, setSpeed, endRound };
