'use strict';
/* =====================================================================
   V5.69.1 · AVISO "ACTUALIZAR AHORA" CONFIABLE
   - Revisa si hay versión nueva cada 3 minutos y al volver a la app
     (los invitados dejan la app abierta toda la fiesta).
   - Si hay una versión esperando, muestra el aviso existente
     (appUpdateBanner · ACTUALIZAR AHORA).
   No reemplaza la lógica de app.js: la complementa.
   ===================================================================== */
(() => {
  if (!('serviceWorker' in navigator)) return;
  const banner = () => document.getElementById('appUpdateBanner');
  let dismissedFor = null;

  async function check() {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) return;
      await reg.update();
      const show = () => {
        const b = banner();
        if (b && b.hidden && reg.waiting && dismissedFor !== reg.waiting.scriptURL) b.hidden = false;
      };
      if (reg.waiting) show();
      if (!reg.__v5691) {
        reg.__v5691 = true;
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          w?.addEventListener('statechange', () => {
            if (w.state === 'installed' && navigator.serviceWorker.controller) show();
          });
        });
      }
    } catch {}
  }

  // Al cerrar el aviso, no volver a mostrarlo para esa misma versión
  document.addEventListener('click', async e => {
    if (!e.target.closest('#dismissAppUpdate')) return;
    const reg = await navigator.serviceWorker.getRegistration();
    dismissedFor = reg?.waiting?.scriptURL || null;
  });

  setTimeout(check, 5000);
  setInterval(check, 3 * 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
})();
