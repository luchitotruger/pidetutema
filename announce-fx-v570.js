'use strict';
/* =====================================================================
   V5.70 · 📣 AVISO DJ CON PIROTECNIA
   V5.70.1 · Se dispara en CADA aviso y encola avisos seguidos.
   V5.70.3 · "Entendido" funciona con avisos del respaldo y la Pantalla
             Fiesta cierra sola los avisos (máx. 25 s).
   V5.70.2 · Respaldo: consulta los avisos cada pocos segundos (el tiempo
             real no siempre llega a la página abierta) y los muestra
             también en la Pantalla Fiesta, incluso en pantalla completa.
   1) Intro: "📣 ¡ATENCIÓN! Se viene un mensaje importante" + 3·2·1
      con vibración.
   2) Explosión de fuegos artificiales y aparece el mensaje real.
   No modifica app.js ni la base de datos.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const vib = p => { try { navigator.vibrate?.(p); } catch {} };
  const host = () => document.fullscreenElement || document.body;
  const soundOn = () => localStorage.getItem('ptt_v569_sound') === '1';

  /* ---------- 🎆 Fuegos artificiales (canvas) ---------- */
  let canvas, cx, parts = [], raf = null, until = 0;
  const COLORS = ['#facc15', '#f472b6', '#22d3ee', '#a3e635', '#fb923c', '#c084fc', '#ffffff'];

  function ensureCanvas(h) {
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'v570-canvas';
      cx = canvas.getContext('2d');
    }
    if (canvas.parentNode !== h) h.appendChild(canvas);
    canvas.width = innerWidth * devicePixelRatio;
    canvas.height = innerHeight * devicePixelRatio;
    cx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  }

  function burst(x, y, n = 70) {
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 5;
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, c: Math.random() < .2 ? '#fff' : color });
    }
    if (soundOn()) boom();
  }

  function rocket() {
    const x = innerWidth * (.15 + Math.random() * .7);
    parts.push({ x, y: innerHeight, vx: (Math.random() - .5) * 1.5, vy: -(8 + Math.random() * 4), life: 1, c: '#fde68a', rocket: true, ty: innerHeight * (.15 + Math.random() * .35) });
  }

  function frame() {
    cx.globalCompositeOperation = 'destination-out';
    cx.fillStyle = 'rgba(0,0,0,.22)';
    cx.fillRect(0, 0, innerWidth, innerHeight);
    cx.globalCompositeOperation = 'lighter';
    const next = [];
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy;
      if (p.rocket) {
        if (p.y <= p.ty) { burst(p.x, p.y); continue; }
      } else { p.vy += .06; p.vx *= .985; p.vy *= .985; p.life -= .014; }
      if (p.life <= 0) continue;
      cx.globalAlpha = Math.max(0, p.life);
      cx.fillStyle = p.c;
      cx.beginPath(); cx.arc(p.x, p.y, p.rocket ? 2.5 : 2.2, 0, 7); cx.fill();
      next.push(p);
    }
    parts = next;
    cx.globalAlpha = 1;
    if (Date.now() < until && Math.random() < .07) rocket();
    if (parts.length || Date.now() < until) raf = requestAnimationFrame(frame);
    else { raf = null; cx.clearRect(0, 0, innerWidth, innerHeight); canvas.remove(); }
  }

  function fireworks(h, ms) {
    if (reduced()) return;
    ensureCanvas(h);
    until = Math.max(until, Date.now() + ms);
    for (let i = 0; i < 4; i++) setTimeout(() => burst(innerWidth * (.2 + Math.random() * .6), innerHeight * (.2 + Math.random() * .3), 90), i * 180);
    if (!raf) raf = requestAnimationFrame(frame);
  }

  /* ---------- 🔈 Sonidos opcionales (interruptor de V5.69) ---------- */
  let ac = null;
  const ctx = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); return ac; } catch { return null; } };
  function beep(f, d = .15) {
    const c = ctx(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'square'; o.frequency.value = f; g.gain.value = .07;
    g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + d);
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + d + .02);
  }
  function boom() {
    const c = ctx(); if (!c) return;
    const b = c.createBuffer(1, c.sampleRate * .4, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = .25;
    s.connect(f).connect(g).connect(c.destination); s.start();
  }

  /* ---------- 📣 Intro ---------- */
  let playing = false;

  async function intro(overlay) {
    playing = true;
    try {
      const card = $('announcementCard');
      card?.classList.remove('v570-card');
      overlay.classList.add('v570-hold');
      document.body.classList.add('v570-open');
      $('v570Intro')?.remove();

      const o = document.createElement('section');
      o.id = 'v570Intro';
      o.className = 'v570-intro';
      o.innerHTML = `
        <div class="v570-rays"></div>
        <div class="v570-box">
          <div class="v570-mega">📣</div>
          <small>¡ATENCIÓN, FIESTA!</small>
          <h1>Se viene un<br>mensaje importante</h1>
          <div class="v570-count">3</div>
          <p>📱 Mira tu celular · 👀 Mira la pantalla</p>
        </div>`;
      host().appendChild(o);
      vib([200, 100, 200]);

      const n = o.querySelector('.v570-count');
      for (const k of ['3', '2', '1']) {
        n.textContent = k;
        n.classList.remove('v570-tick'); void n.offsetWidth; n.classList.add('v570-tick');
        vib(k === '1' ? [300] : [120]);
        if (soundOn()) beep(k === '1' ? 1046 : 784);
        await wait(reduced() ? 300 : 800);
      }

      vib([80, 60, 80, 60, 400]);
      fireworks(host(), 6000);
      o.classList.add('v570-boom');
      await wait(450);
      o.remove();
      overlay.classList.remove('v570-hold');
      overlay.classList.add('v570-reveal');
      card?.classList.add('v570-card');
      setTimeout(() => overlay.classList.remove('v570-reveal'), 1500);
    } finally {
      overlay.classList.remove('v570-hold'); // nunca dejar la tarjeta oculta
      document.body.classList.remove('v570-open');
      playing = false;
    }
  }

  /* ---------- Detectar CADA aviso (V5.70.1) ---------- */
  let lastFire = 0;
  let queued = false;

  async function trigger(ov) {
    if (ov.hidden) return;
    if (Date.now() - lastFire < 300) return;   // mismo aviso detectado dos veces
    if (playing) { queued = true; return; }
    lastFire = Date.now();
    await intro(ov);
    if (queued) { queued = false; lastFire = 0; trigger(ov); }
  }

  function watch() {
    const ov = $('announcementOverlay');
    const msg = $('announcementOverlayMessage');
    if (!ov || !msg || ov.dataset.v5701) return;
    ov.dataset.v5701 = '1';

    new MutationObserver(() => {
      if (ov.hidden) { $('announcementCard')?.classList.remove('v570-card'); return; }
      trigger(ov);
    }).observe(ov, { attributes: true, attributeFilter: ['hidden'] });

    new MutationObserver(() => {
      if (!(msg.textContent || '').trim()) return;
      setTimeout(() => trigger(ov), 30);
    }).observe(msg, { childList: true, characterData: true, subtree: true });

    if (!ov.hidden) trigger(ov);
  }

  setInterval(watch, 1000);
  watch();

  /* ---------- V5.70.2 · Respaldo de avisos ----------
     Usa showAnnouncement() de app.js, que comparte announcementState:
     no hay duplicados y "Entendido", duración y "visto" funcionan igual. */
  const params = new URLSearchParams(location.search);
  const isScreen = () => params.get('modo') === 'pantalla' ||
    (typeof screenModeActive !== 'undefined' && screenModeActive);
  const hasSession = () => typeof session !== 'undefined' && !!session;

  function moveToFullscreen() {
    const ov = $('announcementOverlay');
    const fs = document.fullscreenElement;
    if (ov && fs && ov.parentNode !== fs) fs.appendChild(ov);
    if (ov && !fs && ov.parentNode !== document.body) document.body.appendChild(ov);
  }
  document.addEventListener('fullscreenchange', moveToFullscreen);

  let busy = false;
  async function pollAnnouncements() {
    if (busy || document.visibilityState !== 'visible') return;
    if (hasSession() && !isScreen()) return;          // Panel DJ: no muestra avisos
    if (typeof showAnnouncement !== 'function' || typeof announcementState === 'undefined') return;
    const db = window.__PTT_DB, b = window.PIDE_TU_TEMA_BRIDGE;
    const ev = b?.getEventId?.(), vis = b?.getVisitorToken?.();
    if (!db || !ev) return;
    busy = true;
    try {
      const { data, error } = await db.rpc('get_announcements_v523', { p_event_id: ev, p_visitor_id: vis });
      const a = data?.active;
      if (!error && a && a.id !== announcementState.shownId) {
        moveToFullscreen();
        announcementState.active = a;   // necesario para que "Entendido" funcione
        showAnnouncement(a);
      }
    } catch (e) {
      console.warn('V5.70.2:', e?.message);
    } finally {
      busy = false;
    }
  }

  setInterval(pollAnnouncements, isScreen() ? 4000 : 6000);
  document.addEventListener('visibilitychange', pollAnnouncements);
  setTimeout(pollAnnouncements, 2500);

  /* ---------- V5.70.3 · Cerrar el aviso ---------- */
  // "Entendido": si la app no logra cerrarlo (p. ej. ya confirmado), lo cerramos igual
  document.addEventListener('click', e => {
    if (!e.target.closest('#ackAnnouncement')) return;
    setTimeout(() => {
      const ov = $('announcementOverlay');
      if (ov && !ov.hidden) {
        ov.hidden = true;
        try { clearTimeout(announcementState.timer); clearTimeout(announcementState.reminder); } catch {}
      }
    }, 1500);
  }, true);

  // Pantalla Fiesta: nadie pulsa "Entendido" → se cierra sola
  const SCREEN_MAX_MS = 25000;
  let shownAt = 0;
  setInterval(() => {
    const ov = $('announcementOverlay');
    if (!ov || ov.hidden) { shownAt = 0; return; }
    if (!isScreen()) return;
    if (!shownAt) shownAt = Date.now();
    if (Date.now() - shownAt > SCREEN_MAX_MS && !playing) { ov.hidden = true; shownAt = 0; }
  }, 1000);

  window.PIDE_TU_TEMA_ANNOUNCE_FX = () => {
    const ov = $('announcementOverlay');
    if (ov) { ov.hidden = false; lastFire = 0; trigger(ov); }
  };
})();
