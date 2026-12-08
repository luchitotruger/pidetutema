'use strict';
/* =====================================================================
   V5.73 · 📸 Foto grupal (flashes), 💋 Liga/corbata (sexy), 🍰 Postre (dulces)
   V5.72 · 🎨 EFECTOS SEGÚN EL MOMENTO (reemplaza announce-fx-v570.js)
   Cada aviso del DJ trae su propio efecto:
     🎆 Pirotecnia (por defecto)     🌹 Pétalos de rosa (entrada, ramo)
     💃 Vals (pareja bailando + ❤️)  🪩 Hora loca (disco, luces, saltos)
     🎂 Torta (globos)               🥂 Brindis (burbujas de champaña)
     🎓 Birretes al aire             🌙 Última canción (estrellas)
   El efecto viaja oculto en el texto del aviso (caracteres invisibles),
   así llega igual a celulares y Pantalla Fiesta sin cambios en la base
   de datos. Sin marca, se elige por palabras clave ("vals", "hora loca"…).
   Mantiene todo lo de V5.70.1–V5.70.3: cada aviso, cola, respaldo cada
   pocos segundos, Pantalla Fiesta (también en pantalla completa),
   "Entendido" y cierre automático en Pantalla Fiesta.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const vib = p => { try { navigator.vibrate?.(p); } catch {} };
  const host = () => document.fullscreenElement || document.body;
  const soundOn = () => localStorage.getItem('ptt_v569_sound') === '1';
  const pick = a => a[Math.floor(Math.random() * a.length)];

  /* =================== Temas =================== */
  const THEMES = {
    fireworks: { label: '🎆 Pirotecnia', icon: '📣', kicker: '¡ATENCIÓN, FIESTA!', title: 'Se viene un<br>mensaje importante', motion: 'burst', vib: [200, 100, 200] },
    petals: { label: '🌹 Pétalos de rosa', icon: '🌹', kicker: 'UN MOMENTO ESPECIAL', title: 'Se viene un<br>momento muy especial', motion: 'fall', emojis: ['🌹', '🌸', '🥀', '💮', '🌺'], vib: [80, 120, 80] },
    waltz: { label: '💃 Vals (pareja bailando)', icon: '💃🕺', kicker: 'CON TODO EL AMOR', title: 'Se viene un<br>momento mágico', motion: 'rise', emojis: ['💕', '💖', '🤍', '✨', '💞'], vib: [150, 150, 150], couple: true },
    crazy: { label: '🪩 Hora loca', icon: '🪩', kicker: '¡¡PREPÁRENSE!!', title: '¡¡HORA<br>LOCA!!', motion: 'bounce', emojis: ['🥳', '🎭', '🎉', '🕺', '💃', '🎊', '🤪', '🔥', '🪩'], vib: [60, 40, 60, 40, 60, 40, 60], strobe: true },
    cake: { label: '🎂 Torta / cumpleaños', icon: '🎂', kicker: '¡A CELEBRAR!', title: 'Se viene un<br>momento dulce', motion: 'rise', emojis: ['🎈', '🎈', '🎈', '🎉', '🎂', '🎁'], vib: [100, 80, 100] },
    toast: { label: '🥂 Brindis', icon: '🥂', kicker: '¡COPAS ARRIBA!', title: 'Se viene<br>el brindis', motion: 'bubbles', emojis: ['🥂', '🍾'], vib: [60, 60, 200] },
    caps: { label: '🎓 Birretes al aire', icon: '🎓', kicker: '¡FELICIDADES!', title: 'Se viene un<br>gran momento', motion: 'throw', emojis: ['🎓', '🎓', '🎓', '📜', '⭐'], vib: [120, 80, 120] },
    stars: { label: '🌙 Última canción', icon: '🌙', kicker: 'PARA CERRAR LA NOCHE', title: 'Se viene la<br>última canción', motion: 'twinkle', emojis: ['✨', '⭐', '🌟', '💫'], vib: [200, 200, 200] },
    camera: { label: '📸 Foto grupal (flashes)', icon: '📸', kicker: '¡TODOS A LA FOTO!', title: 'Sonrían…<br>¡se viene la foto!', motion: 'flash', emojis: ['📸', '📷', '📸', '🤳', '✨'], vib: [40, 80, 40, 80, 40], flashes: true },
    sexy: { label: '💋 Liga / corbata (sexy)', icon: '💋', kicker: 'SOLO PARA ADULTOS 😏', title: 'Se viene un<br>momento muy sexy', motion: 'rise', emojis: ['💋', '❤️‍🔥', '🔥', '😏', '💄', '👠', '🌶️', '💋'], vib: [300, 150, 300], sexy: true },
    dessert: { label: '🍰 Postre (dulces)', icon: '🍰', kicker: '¡LLEGÓ LO MÁS DULCE!', title: 'Se viene<br>el postre', motion: 'fall', emojis: ['🍰', '🧁', '🍩', '🍬', '🍭', '🍫', '🍪', '🍦', '🍮', '🍓'], vib: [80, 80, 80] }
  };
  const KEYS = Object.keys(THEMES);

  // Marca invisible al final del texto: U+2063 repetido (índice + 1)
  const MARK = '\u2063';
  const markFor = key => MARK.repeat(Math.max(0, KEYS.indexOf(key)) + 1);
  const stripMark = t => String(t || '').replace(/\u2063+$/, '');

  function guess(text) {
    const t = String(text || '').toLowerCase();
    if (/hora loca/.test(t)) return 'crazy';
    if (/\bliga\b|corbata|sexy|liguero/.test(t)) return 'sexy';
    if (/postre|dulce|helado|mesa de dulces/.test(t)) return 'dessert';
    if (/foto (grupal|de grupo|de generaci)|todos a la foto|sonr[ií]an/.test(t)) return 'camera';
    if (/\bvals\b/.test(t)) return 'waltz';
    if (/ramo|p[eé]talo|(entra|llega|ingres)[a-z]* (de )?los novios|novios.{0,15}(entra|llega)/.test(t)) return 'petals';
    if (/brindis|copas?\b|champ/.test(t)) return 'toast';
    if (/torta|cumplea|pastel/.test(t)) return 'cake';
    if (/titul|generaci[oó]n|gradua|birrete/.test(t)) return 'caps';
    if (/[uú]ltima canci/.test(t)) return 'stars';
    return 'fireworks';
  }

  function themeOf(text) {
    const m = String(text || '').match(/\u2063+$/);
    if (m) return KEYS[m[0].length - 1] || 'fireworks';
    return guess(text);
  }

  // API para otros módulos (Momentos de la noche, selector manual)
  window.PIDE_TU_TEMA_FX_THEMES = Object.fromEntries(KEYS.map(k => [k, THEMES[k].label]));
  window.PIDE_TU_TEMA_FX_MARK = (text, key) => stripMark(text) + markFor(key || 'fireworks');
  window.PIDE_TU_TEMA_FX_GUESS = guess;

  /* =================== Motor de partículas =================== */
  let canvas, cx, parts = [], raf = null, until = 0, cur = 'fireworks';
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

  const W = () => innerWidth, H = () => innerHeight;
  const emojiSize = () => Math.max(26, Math.min(W(), H()) * .07);

  function burst(x, y, n = 70) {
    const color = pick(COLORS);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 5;
      parts.push({ t: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: .06, life: 1, decay: .014, r: 2.2, c: Math.random() < .2 ? '#fff' : color });
    }
    if (soundOn()) boom();
  }

  function rocket() {
    parts.push({ t: 'rocket', x: W() * (.15 + Math.random() * .7), y: H(), vx: (Math.random() - .5) * 1.5, vy: -(8 + Math.random() * 4), life: 1, r: 2.5, c: '#fde68a', ty: H() * (.15 + Math.random() * .35) });
  }

  function spawn(th) {
    const s = emojiSize();
    const e = () => pick(th.emojis);
    switch (th.motion) {
      case 'fall': // pétalos
        parts.push({ t: 'emoji', e: e(), x: Math.random() * W(), y: -40, vx: 0, vy: 1.2 + Math.random() * 1.8, sway: Math.random() * 6, ph: Math.random() * 7, rot: Math.random() * 6, vr: (Math.random() - .5) * .08, s: s * (.55 + Math.random() * .6), life: 1, decay: 0 });
        break;
      case 'rise': // corazones / globos
        parts.push({ t: 'emoji', e: e(), x: Math.random() * W(), y: H() + 40, vx: 0, vy: -(1.2 + Math.random() * 1.8), sway: 1 + Math.random() * 3, ph: Math.random() * 7, rot: 0, vr: 0, s: s * (.6 + Math.random() * .7), life: 1, decay: 0 });
        break;
      case 'bubbles': // champaña
        for (let i = 0; i < 3; i++) parts.push({ t: 'bubble', x: Math.random() * W(), y: H() + 10, vx: 0, vy: -(1.5 + Math.random() * 3), sway: 1 + Math.random() * 2, ph: Math.random() * 7, r: 3 + Math.random() * 9, life: 1, decay: 0 });
        if (Math.random() < .25) parts.push({ t: 'emoji', e: e(), x: Math.random() * W(), y: H() + 40, vx: 0, vy: -(1 + Math.random()), sway: 2, ph: 0, rot: 0, vr: 0, s: s * .9, life: 1, decay: 0 });
        break;
      case 'bounce': // hora loca
        parts.push({ t: 'emoji', e: e(), x: Math.random() * W(), y: H() + 30, vx: (Math.random() - .5) * 6, vy: -(9 + Math.random() * 7), g: .28, rot: 0, vr: (Math.random() - .5) * .3, s: s * (.7 + Math.random() * .8), life: 1, decay: 0 });
        for (let i = 0; i < 4; i++) parts.push({ t: 'dot', x: Math.random() * W(), y: -10, vx: (Math.random() - .5) * 2, vy: 2 + Math.random() * 3, g: .02, life: 1, decay: .006, r: 3 + Math.random() * 3, c: pick(COLORS), sq: true });
        break;
      case 'throw': // birretes
        parts.push({ t: 'emoji', e: e(), x: W() * (.2 + Math.random() * .6), y: H() + 30, vx: (Math.random() - .5) * 4, vy: -(10 + Math.random() * 6), g: .22, rot: 0, vr: (Math.random() - .5) * .35, s: s * (.8 + Math.random() * .6), life: 1, decay: 0 });
        break;
      case 'flash': // cámaras que "disparan"
        parts.push({ t: 'emoji', e: e(), x: W() * (.08 + Math.random() * .84), y: H() * (.12 + Math.random() * .76), vx: 0, vy: 0, rot: (Math.random() - .5) * .5, vr: 0, s: s * (.8 + Math.random() * .9), life: 0, grow: true, decay: .02, max: 1, pop: true });
        if (Math.random() < .5) parts.push({ t: 'glint', x: W() * Math.random(), y: H() * Math.random(), r: 4, life: 1, decay: .05 });
        break;
      case 'twinkle': // estrellas
        parts.push({ t: 'emoji', e: e(), x: Math.random() * W(), y: Math.random() * H(), vx: 0, vy: -.2, rot: 0, vr: 0, s: s * (.4 + Math.random() * .7), life: 0, grow: true, decay: .012, max: 1 });
        break;
    }
  }

  function frame() {
    const th = THEMES[cur];
    if (th.motion === 'burst') {
      cx.globalCompositeOperation = 'destination-out';
      cx.fillStyle = 'rgba(0,0,0,.22)';
      cx.fillRect(0, 0, W(), H());
      cx.globalCompositeOperation = 'lighter';
    } else {
      cx.globalCompositeOperation = 'source-over';
      cx.clearRect(0, 0, W(), H());
    }
    const next = [];
    const tnow = performance.now() / 1000;
    for (const p of parts) {
      if (p.g) p.vy += p.g;
      p.x += p.vx + (p.sway ? Math.sin(tnow * 1.6 + p.ph) * p.sway * .25 : 0);
      p.y += p.vy;
      if (p.vr) p.rot += p.vr;
      if (p.t === 'rocket') {
        if (p.y <= p.ty) { burst(p.x, p.y); continue; }
      } else if (p.t === 'dot' && p.g === .06) { p.vx *= .985; p.vy *= .985; }
      if (p.grow) { p.life += p.pop ? .12 : .03; if (p.life >= p.max) { p.grow = false; } }
      else if (p.decay) p.life -= p.decay;
      if (p.life <= 0 && !p.grow) continue;
      if (p.y > H() + 80 || p.y < -120 || p.x < -120 || p.x > W() + 120) continue;

      cx.globalAlpha = Math.max(0, Math.min(1, p.life));
      if (p.t === 'emoji') {
        cx.save();
        cx.translate(p.x, p.y);
        if (p.rot) cx.rotate(p.rot);
        if (p.pop) cx.scale(.6 + .4 * Math.min(1, p.life), .6 + .4 * Math.min(1, p.life));
        cx.font = `${p.s}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
        cx.textAlign = 'center';
        cx.textBaseline = 'middle';
        cx.fillText(p.e, 0, 0);
        cx.restore();
      } else if (p.t === 'glint') {
        const g = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 60);
        g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        cx.fillStyle = g; cx.beginPath(); cx.arc(p.x, p.y, 60, 0, 7); cx.fill();
      } else if (p.t === 'bubble') {
        cx.strokeStyle = 'rgba(253,230,138,.85)';
        cx.fillStyle = 'rgba(253,230,138,.18)';
        cx.lineWidth = 1.5;
        cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill(); cx.stroke();
      } else {
        cx.fillStyle = p.c;
        if (p.sq) cx.fillRect(p.x, p.y, p.r * 1.6, p.r);
        else { cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill(); }
      }
      next.push(p);
    }
    parts = next;
    cx.globalAlpha = 1;

    if (Date.now() < until) {
      if (th.motion === 'burst') { if (Math.random() < .07) rocket(); }
      else if (Math.random() < (th.motion === 'twinkle' ? .35 : th.motion === 'bounce' ? .5 : th.motion === 'flash' ? .18 : .3)) spawn(th);
    }
    if (parts.length || Date.now() < until) raf = requestAnimationFrame(frame);
    else { raf = null; cx.clearRect(0, 0, W(), H()); canvas.remove(); }
  }

  function play(key, h, ms) {
    if (reduced()) return;
    cur = key;
    const th = THEMES[key];
    ensureCanvas(h);
    until = Math.max(until, Date.now() + ms);
    if (th.motion === 'burst') {
      for (let i = 0; i < 4; i++) setTimeout(() => burst(W() * (.2 + Math.random() * .6), H() * (.2 + Math.random() * .3), 90), i * 180);
    } else {
      for (let i = 0; i < (th.motion === 'twinkle' ? 30 : 18); i++) setTimeout(() => spawn(th), i * 40);
    }
    if (!raf) raf = requestAnimationFrame(frame);

    // Extras visuales
    if (th.strobe) {
      const s = document.createElement('div');
      s.className = 'v572-strobe';
      s.innerHTML = '<span class="v572-ball">🪩</span>';
      h.appendChild(s);
      setTimeout(() => s.remove(), Math.min(ms, 6000));
    }
    if (th.flashes) {
      const f = document.createElement('div');
      f.className = 'v573-flash';
      h.appendChild(f);
      setTimeout(() => f.remove(), Math.min(ms, 5200));
      if (soundOn()) [0, 700, 1500, 2300].forEach(d => setTimeout(shutter, d));
    }
    if (th.sexy) {
      const v = document.createElement('div');
      v.className = 'v573-sexy';
      v.innerHTML = '<span>💋</span>';
      h.appendChild(v);
      setTimeout(() => v.remove(), Math.min(ms, 6500));
    }
    if (th.couple) {
      const c = document.createElement('div');
      c.className = 'v572-couple';
      c.innerHTML = '<span>💃</span><span>🕺</span>';
      h.appendChild(c);
      setTimeout(() => c.remove(), Math.min(ms, 6500));
    }
  }

  /* =================== Sonidos opcionales =================== */
  let ac = null;
  const ctx = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); return ac; } catch { return null; } };
  function beep(f, d = .15, type = 'square') {
    const c = ctx(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f; g.gain.value = .07;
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
  function shutter() {
    const c = ctx(); if (!c) return;
    const b = c.createBuffer(1, c.sampleRate * .08, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = 'highpass'; f.frequency.value = 2500; g.gain.value = .2;
    s.connect(f).connect(g).connect(c.destination); s.start();
  }
  function chime(key) {
    if (!soundOn()) return;
    const notes = { waltz: [523, 659, 784], petals: [659, 784, 988], crazy: [784, 988, 1175, 1568], cake: [523, 659, 784, 1047], toast: [1568, 2093], caps: [523, 784, 1047], stars: [440, 554, 659], sexy: [392, 466, 587], dessert: [784, 988, 1175, 1319] }[key];
    if (notes) notes.forEach((f, i) => setTimeout(() => beep(f, .25, 'triangle'), i * 130));
  }

  /* =================== Intro =================== */
  let playing = false;

  async function intro(overlay) {
    playing = true;
    const key = themeOf($('announcementOverlayMessage')?.textContent);
    const th = THEMES[key];
    try {
      const card = $('announcementCard');
      card?.classList.remove('v570-card');
      card?.setAttribute('data-v572', key);
      overlay.classList.add('v570-hold');
      document.body.classList.add('v570-open');
      $('v570Intro')?.remove();

      const o = document.createElement('section');
      o.id = 'v570Intro';
      o.className = `v570-intro v572-${key}`;
      o.innerHTML = `
        <div class="v570-rays"></div>
        <div class="v570-box">
          <div class="v570-mega">${th.icon}</div>
          <small>${th.kicker}</small>
          <h1>${th.title}</h1>
          <div class="v570-count">3</div>
          <p>📱 Mira tu celular · 👀 Mira la pantalla</p>
        </div>`;
      host().appendChild(o);
      vib(th.vib);

      const n = o.querySelector('.v570-count');
      const step = key === 'crazy' ? 650 : (key === 'waltz' || key === 'sexy') ? 950 : 800;
      for (const k of ['3', '2', '1']) {
        n.textContent = k;
        n.classList.remove('v570-tick'); void n.offsetWidth; n.classList.add('v570-tick');
        vib(k === '1' ? [300] : [120]);
        if (soundOn()) beep(k === '1' ? 1046 : 784);
        await wait(reduced() ? 300 : step);
      }

      vib(key === 'crazy' ? [80, 50, 80, 50, 80, 50, 400] : [80, 60, 80, 60, 400]);
      play(key, host(), key === 'crazy' ? 8000 : 6500);
      chime(key);
      o.classList.add('v570-boom');
      await wait(450);
      o.remove();
      overlay.classList.remove('v570-hold');
      overlay.classList.add('v570-reveal');
      card?.classList.add('v570-card');
      setTimeout(() => overlay.classList.remove('v570-reveal'), 1500);
    } finally {
      overlay.classList.remove('v570-hold');
      document.body.classList.remove('v570-open');
      playing = false;
    }
  }

  /* =================== Detectar CADA aviso (V5.70.1) =================== */
  let lastFire = 0;
  let queued = false;

  async function trigger(ov) {
    if (ov.hidden) return;
    if (Date.now() - lastFire < 300) return;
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

  /* =================== Respaldo de avisos (V5.70.2) =================== */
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
    if (hasSession() && !isScreen()) return;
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
        announcementState.active = a;
        showAnnouncement(a);
      }
    } catch (e) {
      console.warn('V5.72:', e?.message);
    } finally {
      busy = false;
    }
  }
  setInterval(pollAnnouncements, isScreen() ? 4000 : 6000);
  document.addEventListener('visibilitychange', pollAnnouncements);
  setTimeout(pollAnnouncements, 2500);

  /* =================== Cerrar aviso (V5.70.3) =================== */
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

  let shownAt = 0;
  setInterval(() => {
    const ov = $('announcementOverlay');
    if (!ov || ov.hidden) { shownAt = 0; return; }
    if (!isScreen()) return;
    if (!shownAt) shownAt = Date.now();
    if (Date.now() - shownAt > 25000 && !playing) { ov.hidden = true; shownAt = 0; }
  }, 1000);

  /* =================== Panel DJ: selector de efecto =================== */
  function ensureSelector() {
    const pr = $('announcementPriority');
    if (!pr || $('v572Fx')) return;
    const label = document.createElement('label');
    label.className = 'v572-fxsel';
    label.innerHTML = `Efecto<select id="v572Fx">
      <option value="auto">✨ Automático (según el texto)</option>
      ${KEYS.map(k => `<option value="${k}">${THEMES[k].label}</option>`).join('')}
    </select>`;
    (pr.closest('label') || pr).after(label);
  }

  // Al enviar un aviso manual: agrega la marca del efecto elegido
  document.addEventListener('click', e => {
    if (!e.target.closest('#sendAnnouncement')) return;
    const msg = $('announcementMessage');
    const sel = $('v572Fx');
    if (!msg || !sel || /\u2063$/.test(msg.value)) return; // ya marcado (Momentos)
    const key = sel.value === 'auto' ? guess(msg.value) : sel.value;
    msg.value = window.PIDE_TU_TEMA_FX_MARK(msg.value, key);
  }, true);

  setInterval(ensureSelector, 1500);

  /* =================== Pruebas =================== */
  window.PIDE_TU_TEMA_ANNOUNCE_FX = key => {
    if (key && THEMES[key]) { play(key, host(), 6500); chime(key); return; }
    const ov = $('announcementOverlay');
    if (ov) { ov.hidden = false; lastFire = 0; trigger(ov); }
  };
})();
