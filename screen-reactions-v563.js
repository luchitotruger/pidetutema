'use strict';
/* =====================================================================
   V5.63 · 😂 REACCIONES A LA PANTALLA
   📱 Invitado: barra 😂 ❤️ 🔥 👏 mientras hay una foto o saludo en
      pantalla. Detecta lo proyectado en tiempo real (events), sin
      consultar el servidor cada pocos segundos.
   📺 Pantalla: los emojis suben flotando sobre el contenido.
   🎛️ Panel DJ: 🏆 lo más reaccionado + proyectar "la foto de la noche".
   Requiere el SQL v563_reacciones.sql. No modifica app.js.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const db = () => window.__PTT_DB;
  const bridge = () => window.PIDE_TU_TEMA_BRIDGE || {};
  const ev = () => bridge().getEventId?.() || null;
  const me = () => bridge().getVisitorToken?.() || null;
  const isDj = () => !!window.PIDE_TU_TEMA_EXPRESS?.isDj?.();
  const isScreen = new URLSearchParams(location.search).get('modo') === 'pantalla';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const EMOJI = { laugh: '😂', love: '❤️', fire: '🔥', clap: '👏' };
  const COLS = 'projected_photo_id,projected_photo_until,projected_greeting_id,projected_greeting_until';

  /* =================== 📱 INVITADO =================== */
  let proj = {};
  let target = null;   // { kind, id, until }
  let hideTimer = null;

  function computeTarget() {
    const now = Date.now();
    const opts = [];
    const pu = Date.parse(proj.projected_photo_until || '');
    const gu = Date.parse(proj.projected_greeting_until || '');
    if (proj.projected_photo_id && pu > now) opts.push({ kind: 'photo', id: String(proj.projected_photo_id), until: pu });
    if (proj.projected_greeting_id && gu > now) opts.push({ kind: 'greeting', id: String(proj.projected_greeting_id), until: gu });
    opts.sort((a, b) => b.until - a.until);
    return opts[0] || null;
  }

  function ensureBar() {
    let bar = $('v563Bar');
    if (bar) return bar;
    bar = document.createElement('section');
    bar.id = 'v563Bar';
    bar.className = 'v563-bar';
    bar.hidden = true;
    bar.innerHTML = `
      <small>📺 EN PANTALLA AHORA · ¡REACCIONA!</small>
      <div>${Object.entries(EMOJI).map(([k, e]) => `<button type="button" data-v563="${k}" aria-label="${k}">${e}</button>`).join('')}</div>`;
    document.body.appendChild(bar);
    bar.addEventListener('click', e => {
      const b = e.target.closest('[data-v563]');
      if (b) react(b.dataset.v563, b);
    });
    return bar;
  }

  function paintBar() {
    if (isScreen || isDj()) return;
    target = computeTarget();
    const bar = ensureBar();
    const sheetOpen = $('mobileQuickSheet') && !$('mobileQuickSheet').hidden;
    bar.hidden = !target || sheetOpen;
    clearTimeout(hideTimer);
    if (target) hideTimer = setTimeout(paintBar, Math.max(500, target.until - Date.now() + 300));
  }

  function burst(emoji, from) {
    const r = from.getBoundingClientRect();
    for (let i = 0; i < 3; i++) {
      const s = document.createElement('span');
      s.className = 'v563-pop';
      s.textContent = emoji;
      s.style.left = `${r.left + r.width / 2 - 14 + (Math.random() * 40 - 20)}px`;
      s.style.top = `${r.top - 10}px`;
      s.style.animationDelay = `${i * 90}ms`;
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 1400);
    }
  }

  let lastTap = 0;
  async function react(kind, btn) {
    if (!target || Date.now() - lastTap < 450) return;
    lastTap = Date.now();
    burst(EMOJI[kind], btn);
    try { navigator.vibrate?.(25); } catch {}
    try {
      const { data } = await db().rpc('react_screen_v563', {
        p_event_id: ev(), p_visitor_id: me(), p_kind: target.kind, p_target_id: target.id, p_emoji: kind
      });
      if (data?.error === 'not_on_screen') { proj = {}; paintBar(); }
      if (data?.error === 'limit') btn.closest('.v563-bar')?.classList.add('v563-maxed');
    } catch (e) { console.warn('V5.63:', e?.message); }
  }

  async function readProjection() {
    if (!db() || !ev()) return;
    try {
      const { data } = await db().from('events').select(COLS).eq('id', ev()).maybeSingle();
      if (data) {
        const changed = data.projected_photo_id !== proj.projected_photo_id || data.projected_greeting_id !== proj.projected_greeting_id;
        proj = data;
        if (changed) ensureBar().classList.remove('v563-maxed');
        paintBar();
      }
    } catch {}
  }

  let channel = null;
  function subscribe() {
    if (channel || !db() || !ev()) return;
    channel = db().channel(`v563:${ev()}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'events', filter: `id=eq.${ev()}` }, p => {
        const n = p.new || {};
        if (!('projected_photo_id' in n) && !('projected_greeting_id' in n)) return;
        const changed = n.projected_photo_id !== proj.projected_photo_id || n.projected_greeting_id !== proj.projected_greeting_id;
        proj = { ...proj, ...n };
        if (changed) ensureBar().classList.remove('v563-maxed');
        paintBar();
      })
      .subscribe();
  }

  /* =================== 📺 PANTALLA =================== */
  let lastId = null;
  let layer = null;

  function ensureLayer() {
    const host = $('screenMode') || document.body;
    if (!layer) { layer = document.createElement('div'); layer.className = 'v563-layer'; }
    if (layer.parentNode !== host) host.appendChild(layer);
    return layer;
  }

  function floatUp(emoji, delay) {
    const l = ensureLayer();
    const s = document.createElement('span');
    s.className = 'v563-float';
    s.textContent = emoji;
    s.style.left = `${5 + Math.random() * 90}%`;
    s.style.fontSize = `${48 + Math.random() * 48}px`;
    s.style.animationDuration = `${3 + Math.random() * 2}s`;
    s.style.animationDelay = `${delay}ms`;
    l.appendChild(s);
    setTimeout(() => s.remove(), 6000 + delay);
  }

  async function pollScreen() {
    if (!db() || !ev()) return;
    try {
      const { data } = await db().rpc('get_screen_reactions_v563', { p_event_id: ev(), p_since_id: lastId || 0 });
      if (!data) return;
      if (lastId === null) { lastId = data.last_id || 0; return; } // no repite lo anterior al abrir
      const items = data.items || [];
      items.slice(-40).forEach((x, i) => floatUp(EMOJI[x.emoji] || '🔥', i * 120));
      if (items.length) lastId = items[items.length - 1].id;
    } catch (e) { console.warn('V5.63 pantalla:', e?.message); }
  }

  /* =================== 🎛️ PANEL DJ =================== */
  let topList = [];

  async function loadStats() {
    const box = $('v563Top');
    if (!box) return;
    try {
      const { data, error } = await db().rpc('get_screen_reaction_stats_v563', { p_event_id: ev() });
      if (error) throw error;
      topList = data || [];
      const rows = [];
      for (const [i, x] of topList.slice(0, 5).entries()) {
        let visual = '';
        if (x.kind === 'photo' && x.storage_path) {
          let url = '';
          try { url = await window.PIDE_TU_TEMA_INBOX?.signPhoto?.(x.storage_path); } catch {}
          visual = url ? `<img src="${esc(url)}" alt="">` : '<span class="v563-ph">📸</span>';
        } else {
          visual = `<span class="v563-ph">💌</span>`;
        }
        const label = x.kind === 'photo' ? 'Foto' : `Saludo para ${esc(x.recipient || '')}`;
        rows.push(`<div class="v563-row">
          <b>${['🥇', '🥈', '🥉'][i] || i + 1}</b>${visual}
          <span><strong>${label}</strong><small>😂 ${x.laugh} · ❤️ ${x.love} · 🔥 ${x.fire} · 👏 ${x.clap}</small></span>
          <em>${x.total}</em></div>`);
      }
      box.innerHTML = rows.join('') || '<div class="summary-empty">Todavía no hay reacciones.</div>';
      const best = topList.find(x => x.kind === 'photo');
      const btn = $('v563Best');
      if (btn) {
        btn.disabled = !best;
        if (best) btn.setAttribute('data-project-photo', best.target_id); // activa Push "Saliste en pantalla" (V5.58.2) y pausa el carrusel
      }
    } catch (e) {
      box.innerHTML = `<div class="summary-empty">⚠️ ${esc(e?.message || 'No se pudieron cargar las reacciones')}</div>`;
    }
  }

  async function projectBest() {
    const best = topList.find(x => x.kind === 'photo');
    const n = $('v563Notice');
    if (!best) return;
    const { error } = await db().rpc('project_party_photo_v5302', { p_event_id: ev(), p_photo_id: best.target_id, p_seconds: 20 });
    n.textContent = error ? `⚠️ ${error.message}` : '🏆 ¡La foto de la noche está en pantalla! (20 s)';
  }

  function ensurePanel() {
    if ($('v563Panel')) return;
    const dj = $('dj');
    if (!dj) return;
    const sec = document.createElement('section');
    sec.id = 'v563Panel';
    sec.className = 'card v563-panel';
    const after = $('v559Panel') || $('v554Inbox');
    if (after) after.after(sec); else dj.prepend(sec);
    sec.innerHTML = `
      <div class="section-head"><div><small>V5.63 · LO QUE MÁS GUSTÓ</small><h2>😂 Reacciones a la pantalla</h2></div>
        <button type="button" class="icon-button" data-v563-refresh>↻</button></div>
      <p class="muted">Los invitados reaccionan con 😂 ❤️ 🔥 👏 a lo que sale en pantalla.</p>
      <div id="v563Top" class="v563-top"></div>
      <button id="v563Best" type="button" class="primary" disabled>🏆 PROYECTAR LA FOTO DE LA NOCHE</button>
      <div id="v563Notice" class="notice"></div>`;
    sec.querySelector('[data-v563-refresh]').onclick = loadStats;
    $('v563Best').onclick = projectBest;
    loadStats();
  }

  /* =================== CICLO =================== */
  let ticks = 0;
  function tick() {
    if (!ev()) return;
    if (isScreen) {
      const active = $('screenMode') && !$('screenMode').hidden;
      if (active) pollScreen();
      return;
    }
    if (isDj()) {
      ensurePanel();
      const djVisible = $('dj') && !$('dj').hidden;
      if (djVisible && ticks % 10 === 0) loadStats(); // cada 20 s
      return;
    }
    subscribe();
    if (ticks % 15 === 0) readProjection(); // respaldo cada 30 s
    else paintBar();
  }

  function start() {
    const sheet = $('mobileQuickSheet');
    if (sheet) new MutationObserver(paintBar).observe(sheet, { attributes: true, attributeFilter: ['hidden'] });
    setInterval(() => { tick(); ticks++; }, 2000);
  }

  document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', start)
    : start();
})();
