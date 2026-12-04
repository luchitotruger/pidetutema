'use strict';
/* =====================================================================
   V5.67 · INVITADO SIMPLE + ⭐ MI NOCHE
   - Oculta la página larga del invitado. Queda:
       🏠 Inicio (Hola + ✨ ¿Qué quieres hacer? + ⭐ Mi noche + ⚡ En vivo)
       + barra inferior + Hub.
   - Cuando una opción necesita una tarjeta antigua (formulario completo,
     ranking, juegos, voz, calificar, foto…), se muestra SOLO esa tarjeta
     con "← Volver". Todo sigue funcionando por detrás.
   - ⚡ En vivo: batalla, reto, reacciones al tema, momento estrella,
     experiencias sociales, votar la próxima, valorar karaoke.
   - ⭐ Mi noche: actividad, puntos, nivel, logros, canciones y accesos.
   Vista clásica de respaldo: agregar ?clasico=1 a la URL.
   No modifica app.js ni la base de datos.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const api = () => window.PIDE_TU_TEMA_EXPRESS || {};
  const isDj = () => !!api().isDj?.();
  const params = new URLSearchParams(location.search);
  const isScreen = params.get('modo') === 'pantalla';
  const classic = params.get('clasico') === '1';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Elementos que nunca se ocultan aunque estén dentro de #guest
  const KEEP_IDS = [
    'v567Home', 'mobileQuickSheet', 'mobileQuickBackdrop', 'mobileBottomNav', 'mobileMiniPlayer',
    'contextualSheet', 'announcementOverlay', 'partyNotificationDrawer', 'achievementCelebration',
    'numberOneCelebration', 'dedicationSpotlight', 'iosPushGuide', 'toastContainer', 'connectionBar',
    'appUpdateBanner', 'confettiLayer'
  ];

  // Experiencias en vivo que el invitado debe poder encontrar
  const LIVE = [
    ['karaokeRating', '⭐', 'Valora al cantante'],
    ['battleGuestCard', '⚔️', 'Batalla activa'],
    ['socialLiveGuest', '👑', 'Momento en vivo'],
    ['socialPartyGuest', '🎉', 'Participa ahora'],
    ['challengeGuestCard', '⚡', 'Reto de la fiesta'],
    ['liveReactions', '🔥', 'Reacciona al tema'],
    ['nextUpCard', '⏭️', 'Vota la próxima']
  ];

  const active = () => !classic && !isScreen && !isDj() && !!$('guest') && !$('guest').hidden;
  const root = () => $('guest');
  let focusEl = null;

  /* =================== Ocultar / enfocar =================== */
  function clearPaths() {
    document.querySelectorAll('.v567-path').forEach(e => e.classList.remove('v567-path'));
  }

  function markPath(el) {
    const r = root();
    const v548 = $('v548Hub');
    let p = el.parentElement;
    while (p && p !== r && p !== document.body) {
      p.classList.add('v567-path');
      if (p === v548) break;
      p = p.parentElement;
    }
  }

  function applyPaths() {
    clearPaths();
    KEEP_IDS.forEach(id => {
      const e = $(id);
      if (e && root()?.contains(e)) { e.classList.add('v567-keep'); markPath(e); }
    });
    if (focusEl) {
      if (!document.contains(focusEl)) { unfocus(); return; }
      markPath(focusEl);
    }
  }

  function pickCard(el) {
    return el.closest('#v548Hub article, .card[id], section[id], form[id], .card') || el;
  }

  function inScope(el) {
    const r = root();
    const v548 = $('v548Hub');
    if (!el || el.closest?.('.v567-keep')) return false;
    return (r && r.contains(el)) || (v548 && v548.contains(el));
  }

  function focusOn(el) {
    if (!el) return;
    document.querySelectorAll('.v567-focus').forEach(e => e.classList.remove('v567-focus'));
    focusEl = el;
    el.classList.add('v567-focus');
    document.body.classList.add('v567-focusing');
    applyPaths();
    const bar = $('v567Bar');
    if (bar) bar.hidden = false;
  }

  function unfocus(openHub = false) {
    document.querySelectorAll('.v567-focus').forEach(e => e.classList.remove('v567-focus'));
    focusEl = null;
    document.body.classList.remove('v567-focusing');
    applyPaths();
    const bar = $('v567Bar');
    if (bar) bar.hidden = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (openHub) setTimeout(() => $('mobileContextAction')?.click(), 120);
  }

  // Todas las funciones existentes llevan al invitado a su tarjeta con
  // scrollIntoView → al interceptarlo mostramos solo esa tarjeta.
  const originalScroll = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function (...args) {
    try { if (active() && inScope(this)) focusOn(pickCard(this)); } catch {}
    return originalScroll.apply(this, args);
  };

  function closeSheet() {
    $('mobileQuickSheet')?.setAttribute('hidden', '');
    $('mobileQuickBackdrop')?.setAttribute('hidden', '');
    $('mobileBottomNav')?.classList.remove('sheet-open');
    $('mobileMiniPlayer')?.classList.remove('sheet-open');
  }

  function goTo(el) {
    if (!el) return;
    closeSheet();
    focusOn(pickCard(el));
    setTimeout(() => originalScroll.call(el, { behavior: 'smooth', block: 'start' }), 60);
  }

  /* =================== ⚡ En vivo =================== */
  function liveItems() {
    return LIVE.map(([id, icon, label]) => {
      const e = $(id);
      if (!e || e.hidden || e.closest('[hidden]')) return null;
      return { id, icon, label };
    }).filter(Boolean);
  }

  function liveHtml() {
    const items = liveItems();
    if (!items.length) return '';
    return `<div class="v567-live"><small>⚡ EN VIVO AHORA</small><div>${items.map(x =>
      `<button type="button" data-v567-live="${x.id}">${x.icon} ${esc(x.label)}</button>`).join('')}</div></div>`;
  }

  /* =================== 🏠 Inicio =================== */
  function ensureHome() {
    const r = root();
    if (!r) return null;
    let h = $('v567Home');
    if (!h) {
      h = document.createElement('section');
      h.id = 'v567Home';
      h.className = 'v567-home v567-keep';
      r.prepend(h);
    }
    return h;
  }

  function paintHome() {
    const h = ensureHome();
    if (!h) return;
    const name = api().getGuestName?.() || '';
    const eventName = ($('eventName')?.textContent || 'Tu fiesta').replace('✨', '').trim();
    const html = `
      <small>🎧 PIDE TU TEMA</small>
      <h1>${name ? `Hola, ${esc(name)} 👋` : 'Hola 👋'}</h1>
      <p>${esc(eventName)}</p>
      <button type="button" class="primary v567-big" data-v567-hub>✨ ¿QUÉ QUIERES HACER?</button>
      <button type="button" class="v567-night-btn" data-v567-night>⭐ Mi noche</button>
      ${liveHtml()}`;
    if (h.dataset.html !== html) { h.innerHTML = html; h.dataset.html = html; }
  }

  /* =================== ⭐ Mi noche =================== */
  const STATUS = { pending: '⏳ Pendiente', accepted: '✅ En lista', next: '🔥 Próxima', playing: '🔊 Sonando', played: '🎉 Sonó', rejected: '✖️ Cerrada' };

  function hubEnabled(key) {
    const e = api().getHubOptions?.()?.enabled;
    return e ? !!e[key] : key !== 'rating';
  }

  function openNight() {
    const sheet = $('mobileQuickSheet');
    const content = $('mobileQuickContent');
    if (!sheet || !content) return;
    const a = window.__lastMyActivity || {};
    const name = api().getGuestName?.() || 'Invitado';
    const points = $('gamePoints')?.textContent || '0';
    const level = $('gameLevel')?.textContent || 'Calentando motores';
    const icon = $('gameLevelIcon')?.textContent || '🎧';
    const logros = $('achievementCount')?.textContent || $('hubAchievements')?.textContent || '0/6';
    const songs = (a.songs || []).slice(0, 8);
    const myNightReady = $('myNightCard') && !$('myNightCard').hidden;
    const pushOn = $('enablePartyPush') && $('enablePartyPush').hidden;

    $('mobileQuickKicker').textContent = 'TU RESUMEN PERSONAL';
    $('mobileQuickTitle').textContent = '⭐ Mi noche';
    content.innerHTML = `
      <div class="v567-night">
        <div class="v567-me"><span>${esc(icon)}</span><div><b>${esc(name)}</b><small>${esc(level)}</small></div><strong>${esc(points)} pts</strong></div>
        <div class="v567-kpis">
          <article><b>${Number(a.requests) || 0}</b><small>🎵 Pedidas</small></article>
          <article><b>${Number(a.votes) || 0}</b><small>❤️ Votos</small></article>
          <article><b>${Number(a.played) || 0}</b><small>▶️ Sonaron</small></article>
          <article><b>${esc(logros)}</b><small>🏅 Logros</small></article>
        </div>
        <h3>🎵 Mis canciones</h3>
        ${songs.length ? `<div class="v567-songs">${songs.map(s => `
          <div><span><b>${esc(s.title)}</b><small>${esc(s.artist || '')} · ❤️ ${Number(s.votes) || 0}</small></span><em>${STATUS[s.status] || '🎵'}</em></div>`).join('')}</div>`
          : '<p class="v567-empty">Aún no pides canciones. ¡Pide la primera! 🎵</p>'}
        <div class="v567-links">
          <button type="button" data-v567-go="achievementsCard">🏅 Mis logros</button>
          ${myNightReady ? '<button type="button" data-v567-go="myNightCard">🎉 Descargar Mi Noche</button>' : ''}
          <button type="button" data-v567-go="partyPushCard">${pushOn ? '🔔 Avisos activos' : '🔕 Activar avisos'}</button>
          ${hubEnabled('rating') ? '<button type="button" data-v567-go="djFeedbackCard">⭐ Calificar al DJ</button>' : ''}
        </div>
        <button class="quick-sheet-footer" type="button" data-v567-hub>← Volver a ¿Qué quieres hacer?</button>
      </div>`;
    sheet.hidden = false;
    $('mobileQuickBackdrop')?.removeAttribute('hidden');
    $('mobileBottomNav')?.classList.add('sheet-open');
  }

  /* =================== Hub: Mi noche + En vivo =================== */
  function decorateHub() {
    const content = $('mobileQuickContent');
    const grid = content?.querySelector('.v549-hub-grid');
    if (!grid) return;
    if (!content.querySelector('[data-v567-night-hub]')) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'v567-night-btn';
      b.setAttribute('data-v567-night', '1');
      b.setAttribute('data-v567-night-hub', '1');
      b.textContent = '⭐ Mi noche · tu actividad, puntos y canciones';
      grid.after(b);
    }
    let live = content.querySelector('.v567-live');
    const html = liveHtml();
    if (!html) { live?.remove(); return; }
    if (!live) {
      const wrap = document.createElement('div');
      wrap.innerHTML = html;
      grid.before(wrap.firstElementChild);
    } else if (live.outerHTML !== html) {
      live.outerHTML = html;
    }
  }

  /* =================== Barra "Volver" =================== */
  function ensureBar() {
    if ($('v567Bar')) return;
    const b = document.createElement('div');
    b.id = 'v567Bar';
    b.className = 'v567-bar';
    b.hidden = true;
    b.innerHTML = '<button type="button" data-v567-back>← Volver</button><button type="button" data-v567-back-hub>✨ ¿Qué quieres hacer?</button>';
    document.body.appendChild(b);
  }

  /* =================== Clics =================== */
  window.addEventListener('click', e => {
    if (!active()) return;
    const t = e.target;
    if (t.closest('[data-v567-hub]')) { e.preventDefault(); unfocus(true); return; }
    if (t.closest('[data-v567-night]') || t.closest('[data-open-full="myPartyHub"]')) {
      e.preventDefault(); e.stopImmediatePropagation(); openNight(); return;
    }
    const go = t.closest('[data-v567-go]');
    if (go) { e.preventDefault(); goTo($(go.dataset.v567Go)); return; }
    const live = t.closest('[data-v567-live]');
    if (live) { e.preventDefault(); goTo($(live.dataset.v567Live)); return; }
    if (t.closest('[data-v567-back]')) { unfocus(false); return; }
    if (t.closest('[data-v567-back-hub]')) { unfocus(true); return; }
  }, true);

  /* =================== Ciclo =================== */
  function tick() {
    const on = active();
    document.body.classList.toggle('v567-on', on);
    if (!on) return;
    ensureBar();
    paintHome();
    applyPaths();
    decorateHub();
  }

  function start() {
    const content = $('mobileQuickContent');
    if (content) new MutationObserver(() => setTimeout(() => { if (active()) decorateHub(); }, 0))
      .observe(content, { childList: true });
    tick();
    setInterval(tick, 1500);
  }

  window.PIDE_TU_TEMA_FOCUS = el => goTo(typeof el === 'string' ? $(el) : el);

  document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', start)
    : start();
})();
