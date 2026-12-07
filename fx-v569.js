'use strict';
/* =====================================================================
   V5.69 · 🎬 MOMENTOS DE SHOW PARA CADA ACCIÓN
   📸 Foto        → Cámara Polaroid (flash + revelado con TU foto)
   💌 Saludo      → Avión de papel rumbo a la pantalla
   🎤 Karaoke     → Telón de teatro + foco + micrófono
   💞 Dedicatoria → Cassette que se graba y se envuelve en regalo
   🎥 Video       → Claqueta "Escena 1, toma 1… ¡Acción!"
   🍽️ Mesa        → "+N pts para Mesa X" (si Mesa vs Mesa está activo)
   🔊 ¡Está sonando tu canción! → rocola tocando tu disco + confeti
   🔈 Sonidos opcionales (apagados por defecto; interruptor en ⭐ Mi noche)
   Reglas: ≤ 5 s, se salta con un toque, siempre muestra qué se envió.
   No modifica app.js ni la base de datos.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const api = () => window.PIDE_TU_TEMA_EXPRESS || {};
  const ev = () => window.PIDE_TU_TEMA_BRIDGE?.getEventId?.() || 'ev';
  const isDj = () => !!api().isDj?.();
  const isScreen = new URLSearchParams(location.search).get('modo') === 'pantalla';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const STEP_MS = 700;

  /* =================== 🔈 Sonidos (WebAudio, sin archivos) =================== */
  const SOUND_KEY = 'ptt_v569_sound';
  const soundOn = () => localStorage.getItem(SOUND_KEY) === '1';
  let ctx = null;
  function ac() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function tone(freq, start, dur, type = 'square', vol = .08) {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, c.currentTime + start);
    g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + start + dur);
    o.connect(g).connect(c.destination);
    o.start(c.currentTime + start); o.stop(c.currentTime + start + dur + .02);
  }
  function noise(start, dur, vol = .12, hp = 1500) {
    const c = ac(); if (!c) return;
    const b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = 'highpass'; f.frequency.value = hp; g.gain.value = vol;
    s.connect(f).connect(g).connect(c.destination); s.start(c.currentTime + start);
  }
  const SFX = {
    coin: () => { tone(988, 0, .08); tone(1319, .08, .25); },
    shutter: () => { noise(0, .06, .2, 2500); noise(.09, .05, .15, 2500); },
    whoosh: () => noise(0, .5, .1, 600),
    tape: () => { tone(220, 0, .3, 'sawtooth', .04); tone(330, .3, .3, 'sawtooth', .04); },
    clap: () => noise(0, .08, .3, 800),
    curtain: () => noise(0, .7, .06, 300),
    fanfare: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .11, .22, 'triangle', .09)),
    point: () => { tone(1568, 0, .07); tone(2093, .07, .15); }
  };
  const sfx = name => { if (soundOn()) try { SFX[name]?.(); } catch {} };

  /* =================== Motor de escenas =================== */
  let running = null;

  function tablePts(pts, note) {
    const t = localStorage.getItem(`ptt_v565_table:${ev()}`);
    if (!pts || !t || !api().getHubOptions?.()?.tables?.on) return '';
    return `<div class="v569-pts"><i>🪙</i> +${pts} pts para Mesa ${esc(t)}${note ? `<small>${esc(note)}</small>` : ''}</div>`;
  }

  async function scene({ cls, stage, steps, sounds = [], done, sub = '', pts = '' }) {
    if (isScreen || isDj()) return;
    while (running) await running;
    let release;
    running = new Promise(r => { release = r; });
    try {
      $('v569Fx')?.remove();
      const o = document.createElement('section');
      o.id = 'v569Fx';
      o.className = `v569-overlay ${cls}`;
      o.innerHTML = `
        <div class="v569-stage" aria-hidden="true">${stage}</div>
        <p class="v569-step" aria-live="polite"></p>
        <div class="v569-done" hidden><strong>${done}</strong>${sub ? `<small>${sub}</small>` : ''}${pts}</div>
        <span class="v569-skip">Toca para continuar</span>`;
      document.body.appendChild(o);
      document.body.classList.add('v569-open');
      let skipped = false;
      o.addEventListener('click', () => { skipped = true; }, { once: true });

      for (let i = 0; i < steps.length && !skipped; i++) {
        o.dataset.step = String(i);
        o.querySelector('.v569-step').innerHTML = `<span>${steps[i][0]}</span> ${steps[i][1]}`;
        if (sounds[i]) sfx(sounds[i]);
        await wait(reduced() ? 200 : STEP_MS);
      }
      o.dataset.step = 'done';
      o.querySelector('.v569-step').hidden = true;
      o.querySelector('.v569-done').hidden = false;
      sfx('fanfare');
      if (pts) setTimeout(() => sfx('point'), 450);
      try { navigator.vibrate?.([50, 40, 100]); } catch {}
      if (!skipped) {
        await Promise.race([wait(reduced() ? 500 : 1400), new Promise(r => o.addEventListener('click', r, { once: true }))]);
      }
      o.classList.add('v569-out');
      document.body.classList.remove('v569-open');
      setTimeout(() => o.remove(), 300);
    } finally {
      running = null;
      release();
    }
  }

  /* =================== Escenas =================== */
  const S = {
    photo: (url) => scene({
      cls: 'v569-polaroid',
      stage: `<div class="v569-flash"></div>
        <div class="v569-cam"><i class="v569-lens"></i><b class="v569-bulb"></b><span class="v569-slot"></span></div>
        <div class="v569-print"><div class="v569-pic">${url ? `<img src="${esc(url)}" alt="">` : '<span>📸</span>'}</div><em>PIDE TU TEMA</em></div>`,
      steps: [['📸', '¡Sonríe!'], ['⚡', '¡Flash!'], ['🖼️', 'Revelando tu foto…'], ['📺', 'Enviando a la pantalla grande…']],
      sounds: [null, 'shutter', null, 'whoosh'],
      done: '📸 ¡Tu foto llegó al DJ!', sub: 'Si la aprueba, sale en la pantalla 📺',
      pts: tablePts(5, 'al ser aprobada')
    }),

    greeting: (to, msg) => scene({
      cls: 'v569-plane',
      stage: `<div class="v569-screen-tv">📺</div>
        <div class="v569-letter"><small>Para:</small><b>${esc(to)}</b><p>${esc(String(msg || '').slice(0, 70))}${String(msg || '').length > 70 ? '…' : ''}</p></div>
        <div class="v569-airplane">✈️</div><div class="v569-trail"></div>`,
      steps: [['✍️', 'Firmando tu mensaje…'], ['📨', 'Doblando tu carta…'], ['✈️', '¡Despegando!'], ['📺', 'Rumbo a la pantalla…']],
      sounds: [null, null, 'whoosh', null],
      done: '💌 ¡Tu saludo va en camino!', sub: `Para ${esc(to)} · el DJ lo revisará`,
      pts: tablePts(3, 'al ser aprobado')
    }),

    karaoke: (singer, song) => scene({
      cls: 'v569-stagekaraoke',
      stage: `<div class="v569-light"></div><div class="v569-mic">🎤</div>
        <div class="v569-marquee"><small>PRÓXIMO ARTISTA</small><b>${esc(singer)}</b><em>${esc(song?.title || '')}</em></div>
        <div class="v569-curtain l"></div><div class="v569-curtain r"></div><div class="v569-valance"></div>`,
      steps: [['🎭', 'Abriendo el telón…'], ['💡', 'Encendiendo el foco…'], ['🎤', 'Probando micrófono… 1, 2, 3'], ['📋', 'Anotando tu nombre…']],
      sounds: ['curtain', null, 'tape', null],
      done: '🎤 ¡Estás en la lista de artistas!', sub: `${esc(singer)} · ${esc(song?.title || '')}`
    }),

    dedication: (song, to) => scene({
      cls: 'v569-cassette',
      stage: `<div class="v569-tape"><div class="v569-tlabel"><small>Para:</small><b>${esc(to)}</b><em>${esc(song?.title || '')}</em></div>
        <div class="v569-reels"><i></i><i></i></div><div class="v569-rec">● REC</div></div>
        <div class="v569-box"></div><div class="v569-bow">🎀</div>`,
      steps: [['📼', 'Insertando la cinta…'], ['⏺️', 'Grabando tu dedicatoria…'], ['🎀', 'Envolviendo el regalo…'], ['💞', 'Entregando…']],
      sounds: [null, 'tape', null, null],
      done: '💞 ¡Dedicatoria enviada!', sub: `${esc(song?.title || '')} · para ${esc(to)}`
    }),

    video: () => scene({
      cls: 'v569-clapper',
      stage: `<div class="v569-clap"><div class="v569-clap-top"></div>
        <div class="v569-clap-body"><span>PIDE TU TEMA</span><div><b>ESCENA</b><b>TOMA</b><b>DJ</b></div><div><i>1</i><i>1</i><i>LUIS</i></div></div></div>
        <div class="v569-film">${'<i></i>'.repeat(12)}</div>`,
      steps: [['🎬', 'Escena 1, toma 1…'], ['📣', '¡Acción!'], ['🎞️', 'Rebobinando…'], ['📤', 'Enviando al DJ…']],
      sounds: [null, 'clap', null, 'whoosh'],
      done: '🎥 ¡Tu video llegó al DJ!', sub: 'Si lo aprueba, sale en la pantalla 📺'
    }),

    playing: (title) => scene({
      cls: 'v569-nowplaying',
      stage: `<div class="v569-confetti">${'<i></i>'.repeat(24)}</div>
        <div class="v568-juke" data-step="done"><div class="v568-arch"><i></i><i></i><i></i></div>
        <div class="v568-window"><div class="v568-disc"><div class="v568-label"><span>🎵</span></div></div><div class="v568-arm"></div></div>
        <div class="v568-panel"><span class="v568-code">♫ ON AIR</span><div class="v568-title"><em>${esc(title)}</em></div></div>
        <div class="v568-grill"><i></i><i></i><i></i><i></i><i></i></div></div>`,
      steps: [['🔊', '¡Atención!'], ['💃', '¡Tu canción!']],
      sounds: ['coin', null],
      done: '🔊 ¡ESTÁ SONANDO TU CANCIÓN!', sub: `${esc(title)}<br>¡A la pista! 🕺💃`
    })
  };

  window.PIDE_TU_TEMA_FX = S; // para pruebas desde la consola

  /* =================== Conexiones =================== */
  // 1) Express: saludo, dedicatoria, karaoke (+ puntos de mesa en canción)
  function wrapExpress() {
    const x = api();
    if (!x || x.__v569) return;
    if (!x.sendGreeting || !x.sendDedication || !x.sendKaraoke || !x.createSongRequest) return;
    const wrap = (name, after) => {
      const fn = x[name];
      x[name] = async function (...args) {
        const r = await fn.apply(this, args);
        after(...args).catch?.(() => {});
        return r;
      };
      Object.assign(x[name], fn); // conserva marcas (__v568, etc.)
    };
    wrap('sendGreeting', async (type, to, msg) => S.greeting(to, msg));
    wrap('sendDedication', async (song, to) => S.dedication(song, to));
    wrap('sendKaraoke', async (singer, song) => S.karaoke(singer, song));
    wrap('createSongRequest', async () => {
      const chip = tablePts(2);
      if (!chip) return;
      for (let i = 0; i < 30 && $('v568Juke'); i++) await wait(200);
      const t = document.createElement('div');
      t.className = 'v569-chip';
      t.innerHTML = chip;
      document.body.appendChild(t);
      sfx('point');
      setTimeout(() => t.remove(), 2600);
    });
    x.__v569 = true;
  }

  // 2) Foto: vista previa al elegir + éxito por el estado de la tarjeta
  let photoPreview = null, photoPending = false;
  document.addEventListener('change', e => {
    const inp = e.target.closest?.('input[type=file][data-party-photo-input]');
    if (!inp?.files?.[0]) return;
    try { if (photoPreview) URL.revokeObjectURL(photoPreview); } catch {}
    photoPreview = URL.createObjectURL(inp.files[0]);
    photoPending = true;
  }, true);

  const OK_RE = /✅|enviad|recibid|subid|lista para|esperando aprob/i;
  const BAD_RE = /error|no se|fall|inválid|máximo|supera|intenta/i;
  new MutationObserver(muts => {
    if (!photoPending) return;
    for (const m of muts) {
      const el = (m.target.nodeType === 3 ? m.target.parentElement : m.target)?.closest?.('[data-party-photo-status]');
      if (!el) continue;
      const t = el.textContent || '';
      if (BAD_RE.test(t)) { photoPending = false; return; }
      if (OK_RE.test(t)) { photoPending = false; S.photo(photoPreview); return; }
    }
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true });

  // 3) Video: el módulo V5.48 confirma con un alert → lo reemplazamos por la claqueta
  const nativeAlert = window.alert.bind(window);
  window.alert = msg => {
    if (/^Video enviado al DJ/i.test(String(msg)) && !isDj()) { S.video(); return; }
    return nativeAlert(msg);
  };

  // 4) Rocola V5.68: sonido de moneda
  new MutationObserver(muts => {
    for (const m of muts) for (const n of m.addedNodes) if (n.id === 'v568Juke') sfx('coin');
  }).observe(document.body, { childList: true });

  // 5) ¡Está sonando tu canción! (usa el aviso contextual existente)
  function checkPlaying() {
    const sheet = $('contextualSheet');
    if (!sheet || sheet.hidden) return;
    if (($('contextualTitle')?.textContent || '').trim() !== '¡Está sonando!') return;
    const body = ($('contextualBody')?.textContent || '').trim();
    const key = `ptt_v569_playing:${ev()}:${body}`;
    if (!body || sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    sheet.hidden = true;
    S.playing(body.replace(/\s·\s*$/, ''));
  }

  // 6) Interruptor de sonido en ⭐ Mi noche
  function soundToggle() {
    const links = document.querySelector('#mobileQuickContent .v567-links');
    if (!links || links.querySelector('[data-v569-sound]')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('data-v569-sound', '1');
    const paint = () => { b.textContent = soundOn() ? '🔊 Sonidos: ON' : '🔈 Sonidos: OFF'; };
    paint();
    b.onclick = e => {
      e.stopPropagation();
      localStorage.setItem(SOUND_KEY, soundOn() ? '0' : '1');
      paint();
      if (soundOn()) sfx('coin');
    };
    links.appendChild(b);
  }

  setInterval(() => {
    if (isScreen) return;
    wrapExpress();
    if (!isDj()) { checkPlaying(); soundToggle(); }
  }, 800);
})();
