'use strict';
/* =====================================================================
   V5.55–V5.57 · PAQUETE "SHOW DE LA FIESTA"
   V5.55 📺 ¡Saliste en pantalla!  → aviso al invitado cuando el DJ
         proyecta su contenido desde la Bandeja (V5.54).
   V5.56 🎬 Guion de la fiesta     → lanzamientos programados por hora.
   V5.57 🎁 Recuerdo de la noche   → galería final + contacto del DJ.
   Sin tablas nuevas: usa events.hub_options (spotlight, schedule,
   memories). No modifica app.js.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const api = () => window.PIDE_TU_TEMA_EXPRESS || {};
  const inbox = () => window.PIDE_TU_TEMA_INBOX || {};
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  const isScreen = new URLSearchParams(location.search).get('modo') === 'pantalla';
  const EXTRAS = ['spotlight', 'schedule', 'memories'];

  const DEFAULTS = { request: true, photo: true, video: true, voice: true, greeting: true, dedication: true, karaoke: true, games: true, ranking: true, rating: false };
  const CLOSING = { request: false, photo: true, video: true, voice: true, greeting: true, dedication: false, karaoke: false, games: false, ranking: true, rating: true };

  const LABELS = {
    request: '🎵 Pedir canción', photo: '📸 Foto', video: '🎥 Video', voice: '🎙️ Mensaje de voz',
    greeting: '💌 Saludo', dedication: '💞 Dedicar canción', karaoke: '🎤 Karaoke',
    games: '🎮 Juegos', ranking: '🔥 Ranking', rating: '⭐ Calificar al DJ', closing: '🏁 Modo Cierre'
  };

  const KIND_TEXT = { photo: 'Tu foto', video: 'Tu video', greeting: 'Tu saludo', dedication: 'Tu dedicatoria' };

  const isDj = () => !!api().isDj?.();
  const localOpts = () => api().getHubOptions?.() || {};
  let remote = null; // lectura directa de respaldo (solo invitados)
  function opts() {
    const local = localOpts();
    if (isDj() || !remote) return local;
    return String(remote.updated_at || '') > String(local.updated_at || '') ? remote : local;
  }

  /* ---------- Guardado seguro: conserva spotlight/schedule/memories ---------- */
  function wrapSave() {
    const x = api();
    if (!x.saveHubOptions || x.saveHubOptions.__v555) return;
    const original = x.saveHubOptions;
    const wrapped = async function (next) {
      const prev = x.getHubOptions?.() || {};
      const keep = {};
      for (const k of EXTRAS) if (prev[k] !== undefined) keep[k] = prev[k];
      return original.call(x, { ...keep, ...next });
    };
    wrapped.__v555 = true;
    wrapped.__v553 = original.__v553; // evita doble envoltura de V5.53
    x.saveHubOptions = wrapped;
  }

  async function patch(p) {
    wrapSave();
    const cur = opts();
    await api().saveHubOptions({ ...cur, ...p, updated_at: new Date().toISOString() });
  }

  /* =================================================================
     V5.55 · 📺 ¡SALISTE EN PANTALLA!
     ================================================================= */

  // DJ: al pulsar 🎬 en la Bandeja, registra a quién pertenece el contenido
  async function visitorOf(kind, id) {
    const p = inbox().pending?.() || {};
    const pick = list => (list || []).find(x => String(x.id) === String(id));
    if (kind === 'photo') return pick(p.photos)?.visitor_id;
    if (kind === 'greeting') return pick(p.greetings)?.visitor_id;
    if (kind === 'dedication') return pick(p.dedications)?.visitor_id;
    if (kind === 'video') {
      try {
        const db = window.__PTT_DB;
        const { data: s } = await db.auth.getSession();
        const token = s?.session?.access_token;
        const { data } = await db.functions.invoke('manage-party-media', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: { event_id: inbox().eventId?.(), kind: 'video', action: 'list' }
        });
        return (data?.items || []).find(x => String(x.id) === String(id))?.visitor_id;
      } catch { return null; }
    }
    return null;
  }

  window.addEventListener('click', async e => {
    const b = e.target.closest('[data-v554="project"]');
    if (!b || !isDj() || window.__V5582) return;
    const kind = b.dataset.k;
    const v = await visitorOf(kind, b.dataset.id); // se lee antes de que la bandeja se refresque
    if (!v) { console.warn('V5.55: el contenido no trae visitor_id; no se avisará al invitado.'); return; }
    setTimeout(() => {
      patch({ spotlight: { v, kind, at: new Date().toISOString() } }).catch(err => console.warn('V5.55:', err?.message));
    }, 1200);
  }, true);

  // Invitado: celebra cuando el spotlight es suyo
  const SEEN_KEY = 'ptt_v555_spotlight_seen';

  function checkSpotlight() {
    if (isScreen || isDj()) return;
    const s = opts().spotlight;
    const me = window.PIDE_TU_TEMA_BRIDGE?.getVisitorToken?.();
    if (!s || !me || s.v !== me) return;
    if (localStorage.getItem(SEEN_KEY) === s.at) return;
    if (Date.now() - Date.parse(s.at) > 3 * 60 * 1000) return; // muy antiguo
    localStorage.setItem(SEEN_KEY, s.at);
    celebrate(KIND_TEXT[s.kind] || 'Tu contenido');
  }

  function celebrate(what) {
    let o = $('v555Spot');
    if (!o) {
      o = document.createElement('section');
      o.id = 'v555Spot';
      o.className = 'v555-spot';
      document.body.appendChild(o);
      o.onclick = () => { o.hidden = true; };
    }
    o.innerHTML = `<div>
      <span class="v555-confetti">🎉✨🎊</span>
      <b>📺</b>
      <h2>¡SALISTE EN PANTALLA!</h2>
      <p>${esc(what)} está en la pantalla ahora mismo.<br><strong>¡Mira hacia la pantalla! 👀</strong></p>
      <small>Toca para cerrar</small>
    </div>`;
    o.hidden = false;
    try { navigator.vibrate?.([120, 60, 120, 60, 200]); } catch {}
    clearTimeout(o._t);
    o._t = setTimeout(() => { o.hidden = true; }, 9000);
  }

  /* =================================================================
     V5.56 · 🎬 GUION DE LA FIESTA
     ================================================================= */
  const fmtTime = iso => new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });

  function nextAt(hhmm) {
    const [h, m] = hhmm.split(':').map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    if (d.getTime() < Date.now() - 60000) d.setDate(d.getDate() + 1); // cruza medianoche
    return d.toISOString();
  }

  let running = false;

  async function runSchedule() {
    if (!isDj() || running) return;
    const sched = Array.isArray(opts().schedule) ? opts().schedule : [];
    const due = sched.filter(x => !x.done && Date.parse(x.at) <= Date.now());
    if (!due.length) return;

    running = true;
    try {
      const cur = opts();
      let mode = cur.mode === 'closing' ? 'closing' : 'party';
      let enabled = { ...DEFAULTS, ...(cur.enabled || {}) };
      for (const item of due) {
        if (item.key === 'closing') { mode = 'closing'; enabled = { ...CLOSING }; }
        else enabled[item.key] = true;
      }
      const ids = new Set(due.map(x => x.id));
      const schedule = sched.map(x => ids.has(x.id) ? { ...x, done: true } : x);
      await patch({ mode, enabled, schedule });
      renderScheduleList();
    } catch (e) {
      console.warn('V5.56:', e?.message);
    } finally {
      running = false;
    }
  }

  function renderScheduleList() {
    const box = $('v556List');
    if (!box) return;
    const sched = (Array.isArray(opts().schedule) ? opts().schedule : [])
      .slice().sort((a, b) => a.at.localeCompare(b.at));
    box.innerHTML = sched.length ? sched.map(x => `
      <div class="v556-row ${x.done ? 'done' : ''}">
        <b>${fmtTime(x.at)}</b>
        <span>${LABELS[x.key] || x.key}</span>
        <em>${x.done ? '✅ Lanzado' : '⏳ Programado'}</em>
        <button type="button" data-v556-del="${esc(x.id)}" aria-label="Eliminar">🗑️</button>
      </div>`).join('') : '<div class="summary-empty">Sin lanzamientos programados.</div>';
  }

  async function addSchedule() {
    const key = $('v556Key').value;
    const time = $('v556Time').value;
    const n = $('v556Notice');
    if (!time) { n.textContent = 'Elige una hora.'; return; }
    const sched = Array.isArray(opts().schedule) ? opts().schedule : [];
    const item = { id: `s${Date.now()}`, key, at: nextAt(time), done: false };
    n.textContent = 'Guardando…';
    try {
      await patch({ schedule: [...sched, item] });
      n.textContent = `✅ ${LABELS[key]} programado a las ${fmtTime(item.at)}.`;
      renderScheduleList();
    } catch (e) { n.textContent = e?.message || 'No se pudo guardar.'; }
  }

  async function delSchedule(id) {
    const sched = (Array.isArray(opts().schedule) ? opts().schedule : []).filter(x => x.id !== id);
    try { await patch({ schedule: sched }); renderScheduleList(); }
    catch (e) { $('v556Notice').textContent = e?.message || 'No se pudo eliminar.'; }
  }

  /* =================================================================
     V5.57 · 🎁 RECUERDO DE LA NOCHE
     ================================================================= */
  const val = id => ($(id)?.value || '').trim();

  async function publishMemories() {
    const n = $('v557Notice');
    const db = window.__PTT_DB;
    const ev = inbox().eventId?.();
    if (!db || !ev) { n.textContent = 'Evento no disponible.'; return; }
    n.textContent = 'Preparando fotos aprobadas…';
    try {
      const { data, error } = await db.rpc('get_party_photos_v5301', { p_event_id: ev, p_moderation: true });
      if (error) throw error;
      const approved = (data || []).filter(x => x.status !== 'pending' && x.status !== 'rejected').slice(0, 40);
      const photos = [];
      for (const x of approved) {
        const { data: s } = await db.storage.from('party-photos').createSignedUrl(x.storage_path, 7 * 24 * 3600);
        if (s?.signedUrl) photos.push(s.signedUrl);
      }
      const memories = {
        at: new Date().toISOString(),
        title: ($('eventName')?.textContent || 'Nuestra fiesta').replace('✨', '').trim(),
        photos,
        dj: {
          name: val('djAdName') || 'DJ LUIS',
          headline: val('djAdHeadline'),
          whatsapp: val('djAdWhatsapp'),
          instagram: val('djAdInstagram'),
          tiktok: val('djAdTiktok'),
          cta: val('djAdCta') || 'Cotiza tu evento'
        }
      };
      await patch({ memories });
      n.textContent = `✅ Recuerdo publicado con ${photos.length} foto(s). Disponible 7 días.`;
    } catch (e) {
      n.textContent = e?.message || 'No se pudo publicar el recuerdo.';
    }
  }

  async function removeMemories() {
    try { await patch({ memories: null }); $('v557Notice').textContent = 'Recuerdo retirado.'; }
    catch (e) { $('v557Notice').textContent = e?.message || 'No se pudo retirar.'; }
  }

  // Invitado: botón destacado en el Hub
  function paintMemoriesButton() {
    const grid = document.querySelector('.v549-hub-grid');
    if (!grid) return;
    const m = opts().memories;
    let b = grid.querySelector('[data-v549-action="memories"]');
    if (!m) { b?.remove(); return; }
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.dataset.v549Action = 'memories';
      b.className = 'v557-hub';
      b.innerHTML = '<span>🎁</span><strong>Recuerdo de la noche</strong><small>Fotos de la fiesta para guardar</small>';
    }
    if (grid.firstElementChild !== b) grid.prepend(b);
  }

  function openMemories() {
    const m = opts().memories;
    if (!m) return;
    const d = m.dj || {};
    const wa = String(d.whatsapp || '').replace(/\D/g, '');
    const ig = String(d.instagram || '').replace(/^@/, '');
    const tk = String(d.tiktok || '').replace(/^@/, '');

    $('mobileQuickKicker').textContent = 'V5.57 · RECUERDO DE LA NOCHE';
    $('mobileQuickTitle').textContent = `🎁 ${m.title || 'Nuestra fiesta'}`;
    $('mobileQuickContent').innerHTML = `
      <div class="v557-box">
        <p class="v557-intro">Gracias por celebrar con nosotros 💜 Toca una foto para abrirla y guardarla.</p>
        <div class="v557-grid">
          ${(m.photos || []).length
            ? m.photos.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="Foto de la fiesta" loading="lazy"></a>`).join('')
            : '<div class="summary-empty">Pronto habrá fotos aquí.</div>'}
        </div>
        <section class="v557-dj">
          <small>🎧 ¿TE GUSTÓ LA FIESTA?</small>
          <strong>${esc(d.name || 'DJ LUIS')}</strong>
          ${d.headline ? `<p>${esc(d.headline)}</p>` : ''}
          <div class="v557-links">
            ${wa ? `<a class="primary" href="https://wa.me/${wa}" target="_blank" rel="noopener">💬 ${esc(d.cta || 'Cotiza tu evento')}</a>` : ''}
            ${ig ? `<a href="https://instagram.com/${esc(ig)}" target="_blank" rel="noopener">📷 Instagram</a>` : ''}
            ${tk ? `<a href="https://www.tiktok.com/@${esc(tk)}" target="_blank" rel="noopener">🎵 TikTok</a>` : ''}
          </div>
        </section>
        <button class="quick-sheet-footer" type="button" data-v549-action="rating">⭐ Califica al DJ</button>
      </div>`;
  }

  window.addEventListener('click', e => {
    if (!e.target.closest('.v549-hub-grid [data-v549-action="memories"]')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openMemories();
  }, true);

  /* ---------- Panel DJ: Guion + Recuerdo ---------- */
  function ensureDjPanel() {
    if (!isDj() || $('v556Panel')) return;
    const dj = $('dj');
    if (!dj) return;
    const sec = document.createElement('section');
    sec.id = 'v556Panel';
    sec.className = 'card v556-panel';
    const after = $('v552HubPanel');
    if (after) after.after(sec); else dj.appendChild(sec);

    sec.innerHTML = `
      <div class="section-head"><div><small>V5.56 · PROGRAMACIÓN</small><h2>🎬 Guion de la fiesta</h2></div></div>
      <p class="muted">Programa a qué hora se activa cada opción. Se anunciará sola en la Pantalla Fiesta y en los celulares. <b>Mantén este Panel DJ abierto.</b></p>
      <div class="v556-form">
        <select id="v556Key">${Object.entries(LABELS).filter(([k]) => k !== 'request').map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
        <input id="v556Time" type="time">
        <button type="button" class="primary" data-v556-add>＋ PROGRAMAR</button>
      </div>
      <div id="v556List" class="v556-list"></div>
      <div id="v556Notice" class="notice"></div>
      <hr class="v556-sep">
      <div class="section-head"><div><small>V5.57 · CIERRE</small><h2>🎁 Recuerdo de la noche</h2></div></div>
      <p class="muted">Publica una galería con las fotos aprobadas y tu contacto (usa los datos de 📢 Publicidad DJ). Los invitados la verán en su Hub durante 7 días.</p>
      <div class="v556-form v557-actions">
        <button type="button" class="primary" data-v557-publish>🎁 PUBLICAR RECUERDO</button>
        <button type="button" class="tool-button" data-v557-remove>Retirar</button>
      </div>
      <div id="v557Notice" class="notice"></div>`;

    sec.querySelector('[data-v556-add]').onclick = addSchedule;
    sec.querySelector('[data-v557-publish]').onclick = publishMemories;
    sec.querySelector('[data-v557-remove]').onclick = removeMemories;
    sec.addEventListener('click', e => {
      const d = e.target.closest('[data-v556-del]');
      if (d) delSchedule(d.dataset.v556Del);
    });
    renderScheduleList();
  }

  /* ---------- Respaldo: lectura directa para invitados ---------- */
  async function pollGuest() {
    const db = window.__PTT_DB;
    const id = window.PIDE_TU_TEMA_BRIDGE?.getEventId?.();
    if (!db || !id || isDj() || isScreen) return;
    try {
      const { data } = await db.from('events').select('hub_options').eq('id', id).maybeSingle();
      remote = data?.hub_options || null;
    } catch {}
  }

  /* ---------- Ciclo ---------- */
  let ticks = 0;
  function tick() {
    wrapSave();
    if (isDj()) {
      ensureDjPanel();
      if (ticks % 5 === 0) runSchedule();   // cada 10 s
    } else if (!isScreen) {
      if (ticks % 20 === 0) pollGuest();     // respaldo cada 40 s
      checkSpotlight();
      paintMemoriesButton();
    }
    ticks++;
  }

  function start() {
    const content = $('mobileQuickContent');
    if (content) new MutationObserver(() => setTimeout(paintMemoriesButton, 0)).observe(content, { childList: true });
    tick();
    setInterval(tick, 2000);
  }

  document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', start)
    : start();
})();
