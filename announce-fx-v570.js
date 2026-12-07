'use strict';
/* =====================================================================
   V5.70 · 📣 AVISO DJ CON PIROTECNIA
   Cuando llega un "Aviso del DJ" (announcementOverlay):
   1) Intro a pantalla completa: "📣 ¡ATENCIÓN! Se viene un mensaje
      importante" + cuenta regresiva 3·2·1 + vibración en cada número.
   2) Explosión de fuegos artificiales y aparece el mensaje real
      (la tarjeta existente, con su botón de confirmar).
   3) Fuegos artificiales siguen unos segundos detrás del mensaje.
   Funciona en celulares y en la Pantalla Fiesta. Vibración: Android
   (iPhone no permite vibrar desde la web).
   No modifica app.js ni la base de datos.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const vib = p => { try { navigator.vibrate?.(p); } catch {} };
  const soundOn = () => localStorage.getItem('ptt_v569_sound') === '1';

  /* ---------- 🎆 Fuegos artificiales (canvas) ---------- */
  let canvas, cx, parts = [], raf = null, until = 0;
  const COLORS = ['#facc15', '#f472b6', '#22d3ee', '#a3e635', '#fb923c', '#c084fc', '#ffffff'];

  function ensureCanvas(host) {
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'v570-canvas';
      cx = canvas.getContext('2d');
    }
    if (canvas.parentNode !== host) host.appendChild(canvas);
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

  function fireworks(host, ms) {
    if (reduced()) return;
    ensureCanvas(host);
    until = Math.max(until, Date.now() + ms);
    for (let i = 0; i < 4; i++) setTimeout(() => burst(innerWidth * (.2 + Math.random() * .6), innerHeight * (.2 + Math.random() * .3), 90), i * 180);
    if (!raf) raf = requestAnimationFrame(frame);
  }

  /* ---------- 🔈 Sonidos opcionales (mismo interruptor de V5.69) ---------- */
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
    if (playing) return;
    playing = true;
    try {
      const card = $('announcementCard');
      overlay.classList.add('v570-hold');           // oculta la tarjeta real mientras dura la intro
      document.body.classList.add('v570-open');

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
      document.body.appendChild(o);
      vib([200, 100, 200]);

      const n = o.querySelector('.v570-count');
      for (const k of ['3', '2', '1']) {
        n.textContent = k;
        n.classList.remove('v570-tick'); void n.offsetWidth; n.classList.add('v570-tick');
        vib(k === '1' ? [300] : [120]);
        if (soundOn()) beep(k === '1' ? 1046 : 784);
        await wait(reduced() ? 300 : 800);
      }

      // 💥 Revelar
      vib([80, 60, 80, 60, 400]);
      fireworks(document.body, 6000);
      o.classList.add('v570-boom');
      await wait(450);
      o.remove();
      overlay.classList.remove('v570-hold');
      overlay.classList.add('v570-reveal');
      card?.classList.add('v570-card');
      setTimeout(() => overlay.classList.remove('v570-reveal'), 1500);
    } finally {
      document.body.classList.remove('v570-open');
      playing = false;
    }
  }

  /* ---------- Detectar cuando aparece un aviso ---------- */
  let lastMsg = '';
  function watch() {
    const ov = $('announcementOverlay');
    if (!ov || ov.dataset.v570) return;
    ov.dataset.v570 = '1';
    const check = () => {
      if (ov.hidden) { $('announcementCard')?.classList.remove('v570-card'); return; }
      const msg = ($('announcementOverlayMessage')?.textContent || '').trim();
      if (!msg || msg === lastMsg) return;
      lastMsg = msg;
      intro(ov);
    };
    new MutationObserver(check).observe(ov, { attributes: true, attributeFilter: ['hidden'] });
    check();
  }

  setInterval(watch, 1000);
  watch();

  window.PIDE_TU_TEMA_ANNOUNCE_FX = () => { const ov = $('announcementOverlay'); if (ov) { lastMsg = ''; intro(ov); } };
})();
