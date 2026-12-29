// Pemasangan sebagai aplikasi, main tanpa internet, dan pembaruan versi.
import { $ } from './ui/dom.js';

export function setupPwa({ beforeUpdate }) {
  let promptEvent = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); promptEvent = e; });
  addEventListener('appinstalled', () => { promptEvent = null; });

  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  if ('serviceWorker' in navigator && (!local || new URLSearchParams(location.search).has('pwa'))) {
    register(beforeUpdate).catch((error) => console.error('Mode luring tidak aktif:', error));
  }

  return {
    install() {
      if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return null;
      if (promptEvent) return { prompt: () => { promptEvent?.prompt(); promptEvent = null; } };
      if (/iPhone|iPad/.test(navigator.userAgent)) {
        return { hint: 'Untuk memasang di iPhone atau iPad: buka menu Bagikan di Safari, lalu Tambah ke Layar Utama. Simpanan di Safari tidak ikut pindah, jadi unduh berkasnya dulu.' };
      }
      return null;
    },
  };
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
