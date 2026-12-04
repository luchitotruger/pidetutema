'use strict';
/* =====================================================================
   V5.59 · 📺 CARRUSEL AUTOMÁTICO  +  V5.60 · 🍽️ MODO CENA
   - El Panel DJ proyecta solo, en rotación, las fotos, saludos y videos
     YA APROBADOS. Usa las mismas proyecciones que el botón 🎬, así que
     la Pantalla Fiesta no cambia.
   - Prioriza lo que todavía no salió en pantalla.
   - Si proyectas algo a mano (🎬), el carrusel se pausa 40 s.
   - 🍽️ Modo Cena: preset del Hub para la cena + carrusel encendido.
   Requisito: mantener abierto el Panel DJ (igual que el Guion).
   No modifica app.js ni la base de datos.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const api = () => window.PIDE_TU_TEMA_EXPRESS || {};
  const inbox = () => window.PIDE_TU_TEMA_INBOX || {};
  const db = () => window.__PTT_DB;
  const ev = () => inbox().eventId?.() || window.PIDE_TU_TEMA_BRIDGE?.getEventId?.();
  const isDj = () => !!api().isDj?.();

  const KEY = () => `ptt_v559:${ev() || 'ev'}`;
  const DUR = { photo: 10, greeting: 10, video: 11 }; // segundos en pantalla
  const GAP = 4;                                      // pausa entre contenidos
  const MANUAL_PAUSE = 40 * 1000;

  const DINNER = {
    request: true, photo: true, video: true, voice: true, greeting: true,
    dedication: true, karaoke: false, games: false, ranking: false, rating: false
  };

  let st = load();
  let timer = null;
  let pausedUntil = 0;
  let current = null;

  function load() {
    try { return { on: false, kinds: { photo: true, greeting: true, video: true }, shown: {}, ...JSON.parse(localStorage.getItem(KEY()) || '{}') }; }
    catch { return { on: false, kinds: { photo: true, greeting: true, video: true }, shown: {} }; }
  }
  const save = () => localStorage.setItem(KEY(), JSON.stringify(st));

  async function token() {
    const { data } = await db().auth.getSession();
    return data?.session?.access_token || null;
  }

  /* ---------- Contenido aprobado ---------- */
  async function approved() {
    const out = [];
    const tasks = [];

    if (st.kinds.photo) tasks.push(db().rpc('get_party_photos_v5301', { p_event_id: ev(), p_moderation: true })
      .then(({ data }) => (data || []).filter(x => x.status === 'approved')
        .forEach(x => out.push({ kind: 'photo', id: x.id, at: x.created_at }))).catch(() => {}));

    if (st.kinds.greeting) tasks.push(db().rpc('get_party_greetings_v5311', { p_event_id: ev(), p_moderation: true })
      .then(({ data }) => (data || []).filter(x => x.status === 'approved')
        .forEach(x => out.push({ kind: 'greeting', id: x.id, at: x.created_at }))).catch(() => {}));

    if (st.kinds.video) tasks.push((async () => {
      const t = await token();
      const { data } = await db().functions.invoke('manage-party-media', {
        headers: t ? { Authorization: `Bearer ${t}` } : {},
        body: { event_id: ev(), kind: 'video', action: 'list' }
      });
      (data?.items || []).filter(x => x.status === 'approved')
        .forEach(x => out.push({ kind: 'video', id: x.id, at: x.created_at }));
    })().catch(() => {}));

    await Promise.all(tasks);
    return out;
  }

  // Lo nunca mostrado primero (más antiguo antes); luego lo menos reciente
  function pick(list) {
    if (!list.length) return null;
    return list.slice().sort((a, b) => {
      const sa = st.shown[`${a.kind}:${a.id}`] || 0;
      const sb = st.shown[`${b.kind}:${b.id}`] || 0;
      if (sa !== sb) return sa - sb;
      return String(a.at || '').localeCompare(String(b.at || ''));
    })[0];
  }

  /* ---------- Proyectar ---------- */
  async function project(x) {
    if (x.kind === 'photo') {
      const { error } = await db().rpc('project_party_photo_v5302', { p_event_id: ev(), p_photo_id: x.id, p_seconds: DUR.photo });
      if (error) throw error;
    } else if (x.kind === 'greeting') {
      const { error } = await db().rpc('project_party_greeting_v5311', { p_event_id: ev(), p_greeting_id: x.id, p_seconds: DUR.greeting });
      if (error) throw error;
    } else if (x.kind === 'video') {
      const t = await token();
      const call = status => db().functions.invoke('manage-party-media', {
        headers: t ? { Authorization: `Bearer ${t}` } : {},
        body: { event_id: ev(), kind: 'video', action: 'status', id: x.id, status }
      });
      await call('projected');
      // Volver a "aprobado" para que no se repita ni bloquee la pantalla
      setTimeout(() => call('approved').catch(() => {}), DUR.video * 1000);
    }
  }

  /* ---------- Ciclo ---------- */
  async function step() {
    timer = null;
    if (!st.on || !isDj()) return;

    if (Date.now() < pausedUntil) {
      status(`⏸ Pausado por proyección manual (${Math.ceil((pausedUntil - Date.now()) / 1000)} s)`);
      return schedule(5);
    }

    try {
      const x = pick(await approved());
      if (!x) {
        status('Esperando contenido aprobado…');
        return schedule(10);
      }
      await project(x);
      current = x;
      st.shown[`${x.kind}:${x.id}`] = Date.now();
      save();
      const icon = { photo: '📸', greeting: '💌', video: '🎥' }[x.kind];
      status(`▶ En pantalla: ${icon} ${{ photo: 'Foto', greeting: 'Saludo', video: 'Video' }[x.kind]}`);
      schedule(DUR[x.kind] + GAP);
    } catch (e) {
      status(`⚠️ ${e?.message || 'Error al proyectar'}. Reintentando…`);
      schedule(10);
    }
  }

  function schedule(sec) {
    clearTimeout(timer);
    if (st.on) timer = setTimeout(step, sec * 1000);
  }

  function setOn(on) {
    st.on = on;
    save();
    clearTimeout(timer);
    timer = null;
    if (on) step(); else status('Carrusel detenido.');
    render();
  }

  // Proyección manual (🎬) → pausa
  window.addEventListener('click', e => {
    if (!isDj() || !st.on) return;
    if (e.target.closest('[data-v554="project"],[data-project-photo],[data-greeting-project],[data-dedication-action="project"],[data-v5484-status="projected"],[data-karaoke-call],#projectKaraokeWinner,#highlightDedication')) {
      pausedUntil = Date.now() + MANUAL_PAUSE;
      status('⏸ Pausado por proyección manual (40 s)');
    }
  }, true);

  /* ---------- 🍽️ Modo Cena ---------- */
  async function dinner() {
    const n = $('v559Notice');
    try {
      const cur = api().getHubOptions?.() || {};
      await api().saveHubOptions({ ...cur, mode: 'dinner', enabled: { ...DINNER }, updated_at: new Date().toISOString() });
      st.kinds = { photo: true, greeting: true, video: true };
      setOn(true);
      n.textContent = '🍽️ Modo Cena activo: Hub con mensajes, fotos y videos + carrusel encendido.';
      $('v552HubPanel') && window.PIDE_TU_TEMA_HUB_REFRESH?.();
    } catch (e) {
      n.textContent = e?.message || 'No se pudo activar el Modo Cena.';
    }
  }

  async function party() {
    const n = $('v559Notice');
    try {
      const cur = api().getHubOptions?.() || {};
      await api().saveHubOptions({
        ...cur, mode: 'party',
        enabled: { request: true, photo: true, video: true, voice: true, greeting: true, dedication: true, karaoke: true, games: true, ranking: true, rating: false },
        updated_at: new Date().toISOString()
      });
      n.textContent = '🎉 Modo Fiesta activo. El carrusel sigue según tu elección.';
      window.PIDE_TU_TEMA_HUB_REFRESH?.();
    } catch (e) {
      n.textContent = e?.message || 'No se pudo activar el Modo Fiesta.';
    }
  }

  /* ---------- Panel DJ ---------- */
  function status(t) { const s = $('v559Status'); if (s) s.textContent = t; }

  function render() {
    const sec = $('v559Panel');
    if (!sec) return;
    sec.querySelector('[data-v559-toggle]').textContent = st.on ? '⏹ DETENER CARRUSEL' : '▶ INICIAR CARRUSEL';
    sec.querySelector('[data-v559-toggle]').classList.toggle('v559-on', st.on);
    sec.querySelectorAll('[data-v559-kind]').forEach(c => { c.checked = !!st.kinds[c.dataset.v559Kind]; });
  }

  function ensurePanel() {
    if (!isDj() || $('v559Panel')) return;
    const dj = $('dj');
    if (!dj) return;
    const sec = document.createElement('section');
    sec.id = 'v559Panel';
    sec.className = 'card v559-panel';
    const after = $('v554Inbox');
    if (after) after.after(sec); else dj.prepend(sec);

    sec.innerHTML = `
      <div class="section-head"><div><small>V5.59 · PANTALLA AUTOMÁTICA</small><h2>📺 Carrusel en pantalla</h2></div></div>
      <p class="muted">Muestra solo, en rotación, todo lo aprobado. Lo nuevo sale primero. Si proyectas algo con 🎬, el carrusel se pausa 40 s. <b>Mantén este Panel DJ abierto.</b></p>
      <div class="v559-presets">
        <button type="button" class="tool-button" data-v559-dinner>🍽️ MODO CENA</button>
        <button type="button" class="tool-button" data-v559-party>🎉 MODO FIESTA</button>
      </div>
      <div class="v559-kinds">
        <label><input type="checkbox" data-v559-kind="photo"> 📸 Fotos</label>
        <label><input type="checkbox" data-v559-kind="greeting"> 💌 Saludos</label>
        <label><input type="checkbox" data-v559-kind="video"> 🎥 Videos</label>
      </div>
      <button type="button" class="primary" data-v559-toggle></button>
      <div id="v559Status" class="v559-status">${st.on ? 'Iniciando…' : 'Carrusel detenido.'}</div>
      <button type="button" class="tool-button v559-reset" data-v559-reset>↺ Reiniciar orden (mostrar todo de nuevo)</button>
      <div id="v559Notice" class="notice"></div>`;

    sec.querySelector('[data-v559-toggle]').onclick = () => setOn(!st.on);
    sec.querySelector('[data-v559-dinner]').onclick = dinner;
    sec.querySelector('[data-v559-party]').onclick = party;
    sec.querySelector('[data-v559-reset]').onclick = () => { st.shown = {}; save(); status('Orden reiniciado.'); };
    sec.querySelectorAll('[data-v559-kind]').forEach(c => {
      c.onchange = () => { st.kinds[c.dataset.v559Kind] = c.checked; save(); };
    });
    render();
    if (st.on && !timer) step(); // retoma tras recargar el Panel DJ
  }

  setInterval(() => { if (isDj()) ensurePanel(); }, 2000);
})();
