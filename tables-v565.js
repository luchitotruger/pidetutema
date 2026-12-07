'use strict';
/* =====================================================================
   V5.65 · 🍽️ MESA VS MESA
   📱 Invitado: después del nombre elige su mesa (opcional). En el Inicio
      y el Hub ve "🍽️ Mesa 4 · 2° lugar · 128 pts" (tocar para cambiar).
   📺 Pantalla: ranking de mesas cada N segundos + aviso cuando cambia
      el primer lugar + anuncio de la mesa ganadora.
   🎛️ Panel DJ: activar, número de mesas, ranking y proyectar ganadora.
   Config en events.hub_options.tables. Requiere v565_mesa_vs_mesa.sql.
   No modifica app.js.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const api = () => window.PIDE_TU_TEMA_EXPRESS || {};
  const db = () => window.__PTT_DB;
  const ev = () => window.PIDE_TU_TEMA_BRIDGE?.getEventId?.() || null;
  const me = () => window.PIDE_TU_TEMA_BRIDGE?.getVisitorToken?.() || null;
  const isDj = () => !!api().isDj?.();
  const isScreen = new URLSearchParams(location.search).get('modo') === 'pantalla';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MEDAL = ['🥇', '🥈', '🥉'];

  let remote = null;
  const opts = () => {
    const local = api().getHubOptions?.() || {};
    if (isDj() || !remote) return local;
    return String(remote.updated_at || '') > String(local.updated_at || '') ? remote : local;
  };
  const cfg = () => ({ on: false, count: 10, screen: true, every: 90, ...(opts().tables || {}) });

  async function pollOptions() {
    try {
      const { data } = await db().from('events').select('hub_options').eq('id', ev()).maybeSingle();
      remote = data?.hub_options || null;
    } catch {}
  }

  let ranking = [];
  let lastRank = 0;
  async function loadRanking(force = false) {
    if (!force && Date.now() - lastRank < 10000) return ranking;
    lastRank = Date.now();
    try {
      const { data, error } = await db().rpc('get_table_ranking_v565', { p_event_id: ev() });
      if (!error) ranking = data || [];
    } catch {}
    return ranking;
  }

  /* =================== 📱 INVITADO =================== */
  const tableKey = () => `ptt_v565_table:${ev()}`;
  const askedKey = () => `ptt_v565_asked:${ev()}`;
  const myTable = () => Number(localStorage.getItem(tableKey())) || null;

  async function setTable(n) {
    try {
      const { data } = await db().rpc('set_my_table_v565', { p_event_id: ev(), p_visitor_id: me(), p_table: n });
      if (data?.ok === false) { alert('No se pudo guardar la mesa.'); return; }
    } catch { alert('No se pudo guardar la mesa.'); return; }
    if (n) localStorage.setItem(tableKey(), String(n)); else localStorage.removeItem(tableKey());
    localStorage.setItem(askedKey(), '1');
    $('v565Pick')?.remove();
    loadRanking(true).then(paintBadge);
  }

  function showPicker() {
    if ($('v565Pick')) return;
    const { count } = cfg();
    const o = document.createElement('section');
    o.id = 'v565Pick';
    o.className = 'v565-pick';
    o.innerHTML = `
      <div class="v565-card">
        <small>🍽️ MESA VS MESA</small>
        <h1>¿En qué mesa estás?</h1>
        <p>Tu participación suma puntos para tu mesa 🏆</p>
        <div class="v565-grid">${Array.from({ length: count }, (_, i) =>
          `<button type="button" data-v565-t="${i + 1}" class="${myTable() === i + 1 ? 'on' : ''}">${i + 1}</button>`).join('')}</div>
        <button type="button" class="v566-skip" data-v565-none>No tengo mesa / no sé</button>
      </div>`;
    document.body.appendChild(o);
    o.addEventListener('click', e => {
      const b = e.target.closest('[data-v565-t]');
      if (b) setTable(Number(b.dataset.v565T));
      if (e.target.closest('[data-v565-none]')) setTable(null);
    });
  }

  function badgeHtml() {
    const t = myTable();
    if (!t) return `<button type="button" class="v565-badge" data-v565-open>🍽️ Elige tu mesa y suma puntos</button>`;
    const i = ranking.findIndex(r => Number(r.table) === t);
    const r = ranking[i];
    return `<button type="button" class="v565-badge" data-v565-open>🍽️ Mesa ${t}${r ? ` · ${MEDAL[i] || (i + 1) + '°'} lugar · ${r.points} pts` : ''} <small>cambiar</small></button>`;
  }

  function paintBadge() {
    if (!cfg().on) { document.querySelectorAll('.v565-badge').forEach(b => b.remove()); return; }
    const html = badgeHtml();
    const spots = [
      document.querySelector('#v567Home [data-v567-night]'),
      document.querySelector('#mobileQuickContent .v549-hub-grid')
    ];
    spots.forEach(s => {
      if (!s) return;
      let b = s.parentElement.querySelector(':scope > .v565-badge');
      if (!b) { s.insertAdjacentHTML('beforebegin', html); return; }
      if (b.outerHTML !== html) b.outerHTML = html;
    });
  }

  /* =================== 📺 PANTALLA =================== */
  let lastShow = 0;
  let leader = null;

  function screenBox(id, cls) {
    const host = $('screenMode') || document.body;
    let b = $(id);
    if (!b) { b = document.createElement('section'); b.id = id; b.className = cls; b.hidden = true; }
    if (b.parentNode !== host) host.appendChild(b);
    return b;
  }

  function rankingHtml(list) {
    const max = Math.max(1, ...list.map(r => r.points));
    return list.slice(0, 6).map((r, i) => `
      <div class="v565-row"><b>${MEDAL[i] || i + 1}</b><span>Mesa ${esc(r.table)}</span>
        <i><em style="width:${Math.round(r.points * 100 / max)}%"></em></i><strong>${esc(r.points)} pts</strong></div>`).join('');
  }

  function flash(box, html, sec) {
    box.innerHTML = html;
    box.hidden = false;
    clearTimeout(box._t);
    box._t = setTimeout(() => { box.hidden = true; }, sec * 1000);
  }

  let st = 0;
  async function tickScreen() {
    if (!$('screenMode') || $('screenMode').hidden) return;
    if (st++ % 8 === 0) await pollOptions();
    const c = cfg();
    if (!c.on) return;
    const list = await loadRanking();
    const box = screenBox('v565Screen', 'v565-screen');

    // Mesa ganadora (desde el Panel DJ)
    if (c.winner_at && Date.now() - Date.parse(c.winner_at) < 22000 && list[0]) {
      if (box.dataset.w !== c.winner_at) {
        box.dataset.w = c.winner_at;
        flash(box, `<div class="v565-win"><small>🏆 MESA GANADORA</small><h2>MESA ${esc(list[0].table)}</h2><p>${esc(list[0].points)} puntos · ¡Gracias por hacer la fiesta! 🎉</p></div>`, 20);
      }
      return;
    }

    // Cambio de líder
    const top = list[0]?.points > 0 ? String(list[0].table) : null;
    if (leader && top && top !== leader) {
      const t = screenBox('v565Toast', 'v565-toast');
      flash(t, `🔥 ¡La Mesa ${esc(top)} pasó al primer lugar!`, 7);
    }
    if (top) leader = top;

    // Ranking periódico
    if (c.screen && list.some(r => r.points > 0) && Date.now() - lastShow > c.every * 1000 && box.hidden) {
      const busy = ['screenPartyPhoto', 'screenPartyGreeting', 'screenKaraoke', 'v5484ScreenVideo', 'v553Launch']
        .some(id => $(id) && !$(id).hidden);
      if (busy) return;
      lastShow = Date.now();
      flash(box, `<div class="v565-rank"><small>🍽️ MESA VS MESA</small><h2>¿Qué mesa hace la fiesta?</h2>${rankingHtml(list)}<p>📱 Pide, saluda, manda fotos y reacciona para sumar</p></div>`, 12);
    }
  }

  /* =================== 🎛️ PANEL DJ =================== */
  async function saveCfg(patch) {
    const cur = api().getHubOptions?.() || {};
    await api().saveHubOptions({ ...cur, tables: { ...cfg(), ...patch }, updated_at: new Date().toISOString() });
  }

  async function paintDj() {
    const box = $('v565Rank');
    if (!box) return;
    const list = await loadRanking(true);
    box.innerHTML = list.length
      ? `<div class="v565-djlist">${list.map((r, i) => `<div><b>${MEDAL[i] || i + 1}</b><span>Mesa ${esc(r.table)}</span><small>${esc(r.members)} invitados</small><strong>${esc(r.points)} pts</strong></div>`).join('')}</div>`
      : '<div class="summary-empty">Aún no hay invitados con mesa.</div>';
  }

  function ensurePanel() {
    if ($('v565Panel')) return;
    const dj = $('dj');
    if (!dj) return;
    const c = cfg();
    const sec = document.createElement('section');
    sec.id = 'v565Panel';
    sec.className = 'card v565-panel';
    const after = $('v564Panel') || $('v563Panel') || $('v559Panel');
    if (after) after.after(sec); else dj.prepend(sec);
    sec.innerHTML = `
      <div class="section-head"><div><small>V5.65 · COMPETENCIA</small><h2>🍽️ Mesa vs Mesa</h2></div>
        <button type="button" class="icon-button" data-v565-refresh>↻</button></div>
      <p class="muted">Puntos: 📸 foto aprobada 5 · 💌 saludo aprobado 3 · 🎵 canción 2 · 😂 reacción 1.</p>
      <label class="v561-switch"><input type="checkbox" data-v565-on ${c.on ? 'checked' : ''}> Activar Mesa vs Mesa</label>
      <div class="v565-conf">
        <label>Mesas <input type="number" min="1" max="99" value="${c.count}" data-v565-count></label>
        <label>Ranking en pantalla cada <input type="number" min="30" max="600" step="15" value="${c.every}" data-v565-every> s</label>
        <label><input type="checkbox" data-v565-screen ${c.screen ? 'checked' : ''}> Mostrar en pantalla</label>
      </div>
      <div id="v565Rank"></div>
      <button type="button" class="primary" data-v565-winner>🏆 PROYECTAR MESA GANADORA</button>
      <div id="v565Notice" class="notice"></div>`;

    const note = t => { $('v565Notice').textContent = t; };
    const save = async p => { try { await saveCfg(p); note('✅ Guardado.'); } catch (e) { note(e?.message || 'No se pudo guardar.'); } };
    sec.querySelector('[data-v565-on]').onchange = e => save({ on: e.target.checked });
    sec.querySelector('[data-v565-count]').onchange = e => save({ count: Math.min(99, Math.max(1, Number(e.target.value) || 10)) });
    sec.querySelector('[data-v565-every]').onchange = e => save({ every: Math.min(600, Math.max(30, Number(e.target.value) || 90)) });
    sec.querySelector('[data-v565-screen]').onchange = e => save({ screen: e.target.checked });
    sec.querySelector('[data-v565-refresh]').onclick = paintDj;
    sec.querySelector('[data-v565-winner]').onclick = async () => {
      await paintDj();
      if (!ranking[0]?.points) { note('Todavía no hay puntos.'); return; }
      await save({ winner_at: new Date().toISOString() });
      note(`🏆 Mesa ${ranking[0].table} en pantalla (20 s).`);
    };
    paintDj();
  }

  /* =================== CICLO =================== */
  let ticks = 0;
  window.addEventListener('click', e => {
    if (e.target.closest('[data-v565-open]')) { e.preventDefault(); showPicker(); }
  }, true);

  setInterval(async () => {
    if (!ev()) return;
    ticks++;
    if (isScreen) { tickScreen(); return; }
    if (isDj()) { ensurePanel(); if (ticks % 15 === 0 && !$('dj').hidden) paintDj(); return; }
    if (ticks % 20 === 1) await pollOptions();
    if (!cfg().on) { paintBadge(); return; }
    // Preguntar la mesa justo después del nombre (una vez por evento)
    const named = localStorage.getItem(`ptt_v566_named:${ev()}`) && !$('v566Overlay');
    if (named && !localStorage.getItem(askedKey())) showPicker();
    if (ticks % 10 === 0) await loadRanking();
    paintBadge();
  }, 1500);
})();
