// Pemasangan sebagai aplikasi, main tanpa internet, dan pembaruan versi.
import { $, h } from './ui/dom.js';

export function setupPwa({ beforeUpdate }) {
  let promptEvent = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); promptEvent = e; });
  addEventListener('appinstalled', () => { promptEvent = null; });

  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  if ('serviceWorker' in navigator && (!local || new URLSearchParams(location.search).has('pwa'))) {
    register(beforeUpdate).catch((error) => console.error('Mode luring tidak aktif:', error));
  }

  /** Tombol pasang; null bila game sudah dibuka sebagai aplikasi. */
  function installButton() {
    if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return null;
    const hint = h('p', { class: 'muted', role: 'status' });
    const button = h('button', { type: 'button', onclick: async () => {
      if (!promptEvent) { hint.textContent = steps(); return; }
      const event = promptEvent;
      promptEvent = null; // hanya bisa dipakai sekali
      event.prompt();
      const { outcome } = await event.userChoice;
      if (outcome === 'accepted') { button.hidden = true; hint.textContent = 'Terpasang. Buka Wangsa Bandar dari layar utama atau daftar aplikasi.'; }
    } }, 'Pasang sebagai aplikasi');
    return h('div', { class: 'stack install' }, button, hint);
  }
  return { installButton };
}

/** Langkah manual bila browser tidak menyediakan dialog pemasangan. */
function steps() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
    return 'Di Safari, tekan Bagikan lalu Tambah ke Layar Utama. Simpanan di Safari tidak ikut pindah, jadi unduh berkasnya dulu lewat Setelan.';
  }
  if (/Android/.test(ua)) return 'Buka menu browser (⋮), lalu pilih Tambahkan ke layar utama atau Instal aplikasi. Bila sudah terpasang, buka dari layar utama.';
  if (/Edg\//.test(ua)) return 'Buka menu ⋯ > Aplikasi, lalu instal situs ini sebagai aplikasi. Bila sudah terpasang, buka dari daftar aplikasi.';
  if (/Chrome\//.test(ua)) return 'Klik ikon pasang di ujung kanan kolom alamat, atau cari Instal di menu ⋮. Bila sudah terpasang, buka dari daftar aplikasi.';
  return 'Browser ini mungkin belum mendukung pemasangan. Coba buka game ini di Chrome atau Edge.';
}

async function register(beforeUpdate) {
  const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  const bar = $('update');
  let accepted = false;
  const offer = () => { if (reg.waiting && navigator.serviceWorker.controller) bar.hidden = false; };
  const track = (worker) => worker?.addEventListener('statechange', offer);
  track(reg.installing);
  reg.addEventListener('updatefound', () => track(reg.installing));
  offer();
  // Aplikasi terpasang bisa terbuka berhari-hari; periksa lagi saat pemain kembali.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  bar.querySelector('button').addEventListener('click', async () => {
    await beforeUpdate();
    accepted = true;
    reg.waiting?.postMessage('pakai-versi-baru');
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (accepted) location.reload(); });
}
