'use strict';
/* =====================================================================
   V5.64 · 🍰 MODO POSTRE
   Ronda de risas con duración paramétrica (1–30 min, se recuerda):
   1) 📣 Lanzamiento: Hub de postre + Push a todos + carrusel solo fotos.
   2) 😂 Ronda: la pantalla muestra reloj y contador de reacciones.
   3) 🏆 Final: se proyecta sola la foto con más 😂 de la ronda y su
      autor recibe "¡Saliste en pantalla!" (V5.58.2).
   Estado en events.hub_options.dessert. Requiere v564_modo_postre.sql.
   Panel DJ abierto durante la ronda (igual que Carrusel y Guion).
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const api = () => window.PIDE_TU_TEMA_EXPRESS || {};
  const db = () => window.__PTT_DB;
  const ev = () => window.PIDE_TU_TEMA_BRIDGE?.getEventId?.() || null;
  const isDj = () => !!api().isDj?.();
  const isScreen = new URLSearchParams(location.search).get('modo') === 'pantalla';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const MIN_KEY = 'ptt_v564_minutes';
  const DEFAULT_MIN = 7;
  const WINNER_SECONDS = 20;
  const DESSERT_HUB = {
    request: true, photo: true, video: true, voice: true, greeting: true,
    dedication: false, karaoke: false, games: false, ranking: false, rating: false
  };

  let remote = null; // respaldo de lectura en Pantalla
  const opts = () => {
    const local = api().getHubOptions?.() || {};
    if (!remote) return local;
    return String(remote.updated_at || '') > String(local.updated_at || '') ? remote : local;
  };
  const dessert = () => opts().dessert || null;

  const mmss = ms => {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };

  /* ---------- Guardado: conservar "dessert" en cualquier guardado ---------- */
  function wrapSave() {
    const x = api();
    if (!x.saveHubOptions || x.saveHubOptions.__v564) return;
    const original = x.saveHubOptions;
    const wrapped = async function (next) {
      const prev = x.getHubOptions?.() || {};
      const keep = (prev.dessert !== undefined && next?.dessert === undefined) ? { dessert: prev.dessert } : {};
      return original.call(x, { ...keep, ...next });
    };
    // Marcas para que V5.53 y V5.55 no vuelvan a envolver
    wrapped.__v553 = true; wrapped.__v555 = true; wrapped.__v564 = true;
    x.saveHubOptions = wrapped;
  }

  async function patch(p) {
    wrapSave();
    const cur = api().getHubOptions?.() || {};
    await api().saveHubOptions({ ...cur, ...p, updated_at: new Date().toISOString() });
  }

  async function token() {
    const { data } = await db().auth.getSession();
    return data?.session?.access_token || null;
  }

  /* =================== 🎛️ PANEL DJ =================== */
  let endTimer = null;
  let finishing = false;

  function note(t) { const n = $('v564Notice'); if (n) n.textContent = t; }

  // Usa los controles del Carrusel (V5.59) sin tocar su código
  function carousel(kinds, on) {
    const panel = $('v559Panel');
    if (!panel) return;
    panel.querySelectorAll('[data-v559-kind]').forEach(c => {
      const want = !!kinds[c.dataset.v559Kind];
      if (c.checked !== want) { c.checked = want; c.dispatchEvent(new Event('change')); }
    });
    const t = panel.querySelector('[data-v559-toggle]');
    const isOn = t?.classList.contains('v559-on');
    if (t && on !== undefined && isOn !== on) t.click();
  }

  async function broadcast(title, message) {
    try {
      const t = await token();
      if (!t) return;
      await db().functions.invoke('send-event-push', {
        headers: { Authorization: `Bearer ${t}` },
        body: { event_id: ev(), title, message, priority: 'important', duration_seconds: 10, sound_enabled: true, notification_type: 'dessert' }
      });
    } catch (e) { console.warn('V5.64 Push:', e?.message); }
  }

  async function start() {
    const input = $('v564Minutes');
    const minutes = Math.min(30, Math.max(1, Number(input?.value) || DEFAULT_MIN));
    localStorage.setItem(MIN_KEY, String(minutes));
    const now = Date.now();
    const round = { start: new Date(now).toISOString(), end: new Date(now + minutes * 60000).toISOString(), minutes, winner: null, done: false };
    note('Iniciando Modo Postre…');
    try {
      const cur = api().getHubOptions?.() || {};
      await patch({ mode: 'dessert', enabled: { ...DESSERT_HUB }, dessert: round, prev_enabled: cur.enabled || null });
      carousel({ photo: true, greeting: false, video: false }, true);
      broadcast('🍰 ¡Llegó el postre!', `Ronda de risas de ${minutes} min: reacciona 😂 a las fotos en pantalla. ¡La más divertida gana!`);
      note(`🍰 Ronda de risas en curso (${minutes} min).`);
      schedule();
      render();
    } catch (e) { note(e?.message || 'No se pudo iniciar.'); }
  }

  async function finish() {
    const d = dessert();
    if (!d || d.done || finishing) return;
    finishing = true;
    clearTimeout(endTimer);
    note('Calculando la foto del postre…');
    try {
      const { data, error } = await db().rpc('get_dessert_ranking_v564', { p_event_id: ev(), p_since: d.start });
      if (error) throw error;
      const best = (data || [])[0] || null;

      if (best) {
        // Botón temporal: activa Push al autor (V5.58.2) y pausa el carrusel (V5.59)
        const b = document.createElement('button');
        b.hidden = true;
        b.setAttribute('data-project-photo', best.target_id);
        document.body.appendChild(b);
        b.click();
        b.remove();
        const { error: pe } = await db().rpc('project_party_photo_v5302', { p_event_id: ev(), p_photo_id: best.target_id, p_seconds: WINNER_SECONDS });
        if (pe) throw pe;
      }

      await patch({
        dessert: { ...d, done: true, end: new Date().toISOString(), winner: best ? { id: best.target_id, laugh: best.laugh, total: best.total, at: new Date().toISOString() } : null }
      });
      carousel({ photo: true, greeting: true, video: true });
      note(best ? `🏆 Foto del postre en pantalla: 😂 ${best.laugh} · total ${best.total}.` : 'Ronda terminada. No hubo reacciones a fotos.');
      render();
    } catch (e) {
      note(`⚠️ ${e?.message || 'No se pudo cerrar la ronda'}`);
    } finally {
      finishing = false;
    }
  }

  async function cancel() {
    const d = dessert();
    if (!d) return;
    clearTimeout(endTimer);
    try {
      await patch({ dessert: { ...d, done: true, cancelled: true } });
      carousel({ photo: true, greeting: true, video: true });
      note('Ronda cancelada.');
      render();
    } catch (e) { note(e?.message || 'No se pudo cancelar.'); }
  }

  async function backToParty() {
    try {
      const cur = api().getHubOptions?.() || {};
      await patch({
        mode: 'party',
        enabled: cur.prev_enabled || { request: true, photo: true, video: true, voice: true, greeting: true, dedication: true, karaoke: true, games: true, ranking: true, rating: false }
      });
      note('🎉 Modo Fiesta activo.');
    } catch (e) { note(e?.message || 'No se pudo cambiar.'); }
  }

  function schedule() {
    clearTimeout(endTimer);
    const d = dessert();
    if (!d || d.done) return;
    endTimer = setTimeout(finish, Math.max(0, Date.parse(d.end) - Date.now()));
  }

  function render() {
    const sec = $('v564Panel');
    if (!sec) return;
    const d = dessert();
    const live = d && !d.done;
    sec.querySelector('[data-v564-start]').hidden = !!live;
    sec.querySelector('[data-v564-finish]').hidden = !live;
    sec.querySelector('[data-v564-cancel]').hidden = !live;
    $('v564Minutes').disabled = !!live;
  }

  function tickDj() {
    const d = dessert();
    const s = $('v564Status');
    if (!s) return;
    if (d && !d.done) {
      const left = Date.parse(d.end) - Date.now();
      s.textContent = `🍰 Ronda en curso · ⏱ ${mmss(left)} restantes`;
      if (left <= 0) finish();
    } else if (d?.winner) {
      s.textContent = `🏆 Última foto del postre: 😂 ${d.winner.laugh} · total ${d.winner.total}`;
    } else {
      s.textContent = 'Listo para iniciar.';
    }
  }

  function ensurePanel() {
    if ($('v564Panel')) return;
    const dj = $('dj');
    if (!dj) return;
    const sec = document.createElement('section');
    sec.id = 'v564Panel';
    sec.className = 'card v564-panel';
    const after = $('v563Panel') || $('v559Panel') || $('v554Inbox');
    if (after) after.after(sec); else dj.prepend(sec);
    const minutes = Number(localStorage.getItem(MIN_KEY)) || DEFAULT_MIN;

    sec.innerHTML = `
      <div class="section-head"><div><small>V5.64 · MOMENTO SENTADO</small><h2>🍰 Modo Postre</h2></div></div>
      <p class="muted">Ronda de risas: el carrusel muestra solo fotos, la pantalla cuenta las reacciones y al final se proyecta la foto con más 😂. <b>Mantén este Panel DJ abierto.</b></p>
      <label class="v564-min">⏱ Duración de la ronda
        <input id="v564Minutes" type="number" min="1" max="30" step="1" value="${minutes}"> minutos
      </label>
      <div class="v564-actions">
        <button type="button" class="primary" data-v564-start>🍰 INICIAR MODO POSTRE</button>
        <button type="button" class="primary" data-v564-finish hidden>🏆 TERMINAR AHORA Y PREMIAR</button>
        <button type="button" class="tool-button" data-v564-cancel hidden>Cancelar ronda</button>
        <button type="button" class="tool-button" data-v564-party>🎉 Volver a Modo Fiesta</button>
      </div>
      <div id="v564Status" class="v564-status"></div>
      <div id="v564Notice" class="notice"></div>`;

    sec.querySelector('[data-v564-start]').onclick = start;
    sec.querySelector('[data-v564-finish]').onclick = finish;
    sec.querySelector('[data-v564-cancel]').onclick = cancel;
    sec.querySelector('[data-v564-party]').onclick = backToParty;
    render();
    schedule(); // retoma la ronda si se recargó el Panel DJ
  }

  /* =================== 📺 PANTALLA =================== */
  let count = { total: 0, laugh: 0 };
  let lastCount = 0;

  function ensureStrip() {
    const host = $('screenMode') || document.body;
    let s = $('v564Strip');
    if (!s) { s = document.createElement('div'); s.id = 'v564Strip'; s.className = 'v564-strip'; s.hidden = true; }
    if (s.parentNode !== host) host.appendChild(s);
    let w = $('v564Winner');
    if (!w) { w = document.createElement('div'); w.id = 'v564Winner'; w.className = 'v564-winner'; w.hidden = true; }
    if (w.parentNode !== host) host.appendChild(w);
    return { s, w };
  }

  async function pollCount(d) {
    if (lastCount && Date.now() - lastCount < 3000) return;
    lastCount = Date.now();
    try {
      const { data } = await db().rpc('get_dessert_count_v564', { p_event_id: ev(), p_since: d.start });
      if (data) count = data;
    } catch {}
  }

  async function pollOptions() {
    try {
      const { data } = await db().from('events').select('hub_options').eq('id', ev()).maybeSingle();
      remote = data?.hub_options || null;
    } catch {}
  }

  let screenTicks = 0;
  async function tickScreen() {
    if (!$('screenMode') || $('screenMode').hidden || !ev()) return;
    if (screenTicks++ % 8 === 0) await pollOptions(); // respaldo cada 8 s
    const { s, w } = ensureStrip();
    const d = dessert();

    if (d && !d.done && Date.parse(d.end) > Date.now()) {
      await pollCount(d);
      s.hidden = false;
      s.innerHTML = `<span>🍰 RONDA DE RISAS</span><b>⏱ ${mmss(Date.parse(d.end) - Date.now())}</b><span>😂 ${count.laugh} · ${count.total} reacciones</span><em>📱 ¡Reacciona a las fotos!</em>`;
    } else {
      s.hidden = true;
    }

    const win = d?.winner;
    if (win && Date.now() - Date.parse(win.at) < (WINNER_SECONDS + 2) * 1000) {
      w.hidden = false;
      w.innerHTML = `<small>🏆 ¡LA FOTO DEL POSTRE!</small><b>😂 ${esc(win.laugh)} risas · ${esc(win.total)} reacciones</b>`;
    } else {
      w.hidden = true;
    }
  }

  /* =================== CICLO =================== */
  setInterval(() => {
    if (!ev()) return;
    if (isScreen) { tickScreen(); return; }
    if (isDj()) { wrapSave(); ensurePanel(); tickDj(); render(); }
  }, 1000);
})();
