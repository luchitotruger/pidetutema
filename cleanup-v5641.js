'use strict';
/* =====================================================================
   V5.64.1 · 😂🍰 REACCIONES Y MODO POSTRE EN EL CENTRO DE LIMPIEZA
   - Agrega el módulo "Reacciones y Modo Postre" al 🧹 Centro de Limpieza
     del Evento (KPI + botón LIMPIAR).
   - "CERRAR Y LIMPIAR EVENTO" también borra estos datos.
   - El resumen de V5.62 incluye las reacciones automáticamente.
   Requiere v5641_limpieza.sql. No modifica app.js.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const db = () => window.__PTT_DB;
  const ev = () => window.PIDE_TU_TEMA_BRIDGE?.getEventId?.() || null;
  const isDj = () => !!window.PIDE_TU_TEMA_EXPRESS?.isDj?.();

  let stats = null;
  let loading = false;

  async function loadStats() {
    if (loading || !isDj() || !ev()) return;
    loading = true;
    try {
      const { data, error } = await db().rpc('screen_data_stats_v5641', { p_event_id: ev() });
      if (error) throw error;
      stats = data;
      paint();
    } catch (e) {
      console.warn('V5.64.1:', e?.message);
    } finally {
      loading = false;
    }
  }

  function paint() {
    if (!stats) return;
    const n = Number(stats.reactions) || 0;
    const extra = stats.dessert_active ? ' · 🍰 ronda activa' : stats.dessert ? ' · 🍰 ronda guardada' : '';
    const hasData = n > 0 || stats.dessert;

    // KPI (también lo usa el resumen de V5.62)
    const kpis = $('eventCleanupKpis');
    if (kpis) {
      let a = kpis.querySelector('[data-v5641-kpi]');
      if (!a) {
        a = document.createElement('article');
        a.setAttribute('data-v5641-kpi', '1');
        kpis.appendChild(a);
      }
      a.innerHTML = `<span>😂</span><b>${n}</b><small>Reacciones en pantalla</small>`;
    }

    // Módulo con botón LIMPIAR
    const mods = $('cleanupModules');
    if (mods) {
      let m = mods.querySelector('[data-v5641-module]');
      if (!m) {
        m = document.createElement('div');
        m.className = 'cleanup-module';
        m.setAttribute('data-v5641-module', '1');
        mods.appendChild(m);
      }
      m.innerHTML = `<span>😂🍰 <b>Reacciones y Modo Postre</b><small>${n} registros${extra}</small></span>
        <button type="button" data-v5641-clean ${hasData ? '' : 'disabled'}>🗑️ LIMPIAR</button>`;
    }
  }

  async function clean(silent = false) {
    const notice = $('eventCleanupNotice');
    if (!silent && !confirm('¿Limpiar Reacciones en pantalla y Modo Postre de este evento?\n\nEsta acción es permanente.')) return;
    try {
      const { data, error } = await db().rpc('cleanup_screen_data_v5641', { p_event_id: ev() });
      if (error) throw error;
      if (!silent && notice) notice.textContent = `✅ ${data?.deleted_reactions || 0} reacción(es) eliminadas · Modo Postre reiniciado`;
      await loadStats();
    } catch (e) {
      if (notice) notice.textContent = `⚠️ Reacciones/Postre: ${e?.message || 'no se pudo limpiar'}`;
    }
  }

  // Botón LIMPIAR del módulo
  document.addEventListener('click', e => {
    if (e.target.closest('[data-v5641-clean]')) clean(false);
    if (e.target.closest('#refreshEventCleanup')) setTimeout(loadStats, 300);
  });

  function watch() {
    // El Centro de Limpieza re-dibuja sus listas: volver a pintar el módulo
    ['cleanupModules', 'eventCleanupKpis'].forEach(id => {
      const el = $(id);
      if (el && !el.dataset.v5641) {
        el.dataset.v5641 = '1';
        new MutationObserver(() => {
          if (!el.querySelector('[data-v5641-module],[data-v5641-kpi]')) paint();
        }).observe(el, { childList: true });
      }
    });

    // "CERRAR Y LIMPIAR EVENTO" exitoso → limpiar también estos datos
    const notice = $('eventCleanupNotice');
    if (notice && !notice.dataset.v5641) {
      notice.dataset.v5641 = '1';
      let lastDone = '';
      new MutationObserver(() => {
        const t = notice.textContent || '';
        if (t.startsWith('✅ Evento limpiado') && t !== lastDone) {
          lastDone = t;
          clean(true);
        }
      }).observe(notice, { childList: true, characterData: true, subtree: true });
    }
  }

  let ticks = 0;
  setInterval(() => {
    if (!isDj() || !$('eventCleanupCenter')) return;
    watch();
    if (ticks++ % 15 === 0) loadStats(); // cada 30 s
  }, 2000);
})();
