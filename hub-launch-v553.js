'use strict';
/* =====================================================================
   V5.53 · LANZAMIENTO DE OPCIONES
   Cuando el DJ habilita una opción en "🎛️ Opciones del Hub":
   - 📱 Celular: etiqueta ✨ NUEVO en el Hub (10 min) + aviso tocable.
   - 📺 Pantalla Fiesta: anuncio grande durante 10 segundos.
   Sin tablas nuevas: guarda las fechas de lanzamiento en
   events.hub_options.launched. No modifica app.js.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const api = () => window.PIDE_TU_TEMA_EXPRESS || {};

  const LABELS = {
    request:    ['🎵', 'Pedir canción', 'Pide tu canción y súbela en el ranking'],
    photo:      ['📸', 'Foto del Momento', 'Tu foto puede salir en esta pantalla'],
    video:      ['🎥', 'Video del Momento', 'Graba 8 segundos y sal en pantalla'],
    voice:      ['🎙️', 'Mensaje de voz', 'Envíale un audio al DJ'],
    greeting:   ['💌', 'Saludos', 'Tu mensaje puede salir en pantalla'],
    dedication: ['💞', 'Dedica una canción', 'Sorprende a alguien con su canción'],
    karaoke:    ['🎤', 'Karaoke', 'Inscríbete y canta frente a todos'],
    games:      ['🎮', 'Juegos', 'Participa y gana'],
    ranking:    ['🔥', 'Ranking', 'Vota por tus favoritas'],
    rating:     ['⭐', 'Califica al DJ', 'Tu opinión me ayuda a mejorar']
  };

  // Mismos valores por defecto que el Modo Fiesta de V5.52
  const DEFAULTS = {
    request: true, photo: true, video: true, voice: true, greeting: true,
    dedication: true, karaoke: true, games: true, ranking: true, rating: false
  };

  const NEW_MS = 10 * 60 * 1000;
  const isScreen = new URLSearchParams(location.search).get('modo') === 'pantalla';

  let remote = null;   // última lectura directa desde Supabase
  let ready = false;   // ya hubo al menos una lectura válida
  let primed = false;  // lanzamientos previos marcados como vistos
  const seen = new Set();

  /* ---------- Lectura de opciones ---------- */
  function opts() {
    const local = api().getHubOptions?.() || null;
    if (!remote) return local;
    if (!local) return remote;
    return String(remote.updated_at || '') > String(local.updated_at || '') ? remote : local;
  }

  const launched = () => opts()?.launched || {};

  async function poll() {
    const db = window.__PTT_DB;
    const id = window.PIDE_TU_TEMA_BRIDGE?.getEventId?.();
    if (!db || !id) return;
    try {
      const { data, error } = await db.from('events')
        .select('hub_options').eq('id', id).maybeSingle();
      if (!error && data) {
        remote = data.hub_options || null;
        ready = true;
      }
    } catch {}
  }

  /* ---------- DJ: registrar qué opciones se lanzan al guardar ---------- */
  function wrapSave() {
    const x = api();
    if (!x.saveHubOptions || x.saveHubOptions.__v553) return;
    const original = x.saveHubOptions;

    const wrapped = async function (next) {
      const prev = x.getHubOptions?.() || {};
      const before = { ...DEFAULTS, ...(prev.enabled || {}) };
      const l = { ...(prev.launched || {}) };
      const now = new Date().toISOString();

      for (const [key, on] of Object.entries(next?.enabled || {})) {
        if (on && !before[key]) l[key] = now;  // recién habilitada → lanzamiento
        if (!on) delete l[key];
      }
      return original.call(x, { ...next, launched: l });
    };

    wrapped.__v553 = true;
    x.saveHubOptions = wrapped;
  }

  /* ---------- Detectar lanzamientos nuevos ---------- */
  function fresh() {
    if (!ready && !api().getHubOptions?.()) return [];
    const out = [];
    for (const [key, ts] of Object.entries(launched())) {
      const id = `${key}@${ts}`;
      if (seen.has(id)) continue;
      seen.add(id);
      if (primed && LABELS[key]) out.push(key);
    }
    primed = true; // lo que ya existía al abrir la página no se anuncia
    return out;
  }

  /* ---------- 📱 Hub: etiqueta ✨ NUEVO ---------- */
  function paintBadges() {
    const grid = document.querySelector('.v549-hub-grid');
    if (!grid) return;
    const l = launched();
    const now = Date.now();

    grid.querySelectorAll('[data-v549-action]').forEach(b => {
      const t = Date.parse(l[b.dataset.v549Action] || '');
      const isNew = !!t && now - t < NEW_MS && !b.hidden;
      let tag = b.querySelector('.v553-new');

      if (isNew && !tag) {
        tag = document.createElement('em');
        tag.className = 'v553-new';
        tag.textContent = '✨ NUEVO';
        b.appendChild(tag);
      }
      if (!isNew && tag) tag.remove();
      b.classList.toggle('v553-glow', isNew);
    });
  }

  /* ---------- 📱 Aviso tocable en el celular ---------- */
  function guestToast(key) {
    const [icon, title] = LABELS[key];
    let t = $('v553Toast');
    if (!t) {
      t = document.createElement('button');
      t.id = 'v553Toast';
      t.type = 'button';
      t.className = 'v553-toast';
      t.hidden = true;
      document.body.appendChild(t);
      t.onclick = () => {
        t.hidden = true;
        $('mobileContextAction')?.click(); // abre "¿Qué quieres hacer?"
      };
    }
    t.innerHTML = `<span>${icon}</span><span><small>✨ NUEVO EN LA FIESTA</small><b>${title}</b></span><i>›</i>`;
    t.hidden = false;
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.hidden = true; }, 8000);
    try { navigator.vibrate?.(80); } catch {}
  }

  /* ---------- 📺 Anuncio en Pantalla Fiesta ---------- */
  const queue = [];
  let showing = false;

  function screenShow() {
    if (showing || !queue.length) return;
    const key = queue.shift();
    const [icon, title, sub] = LABELS[key];

    // Dentro de screenMode para que se vea también en pantalla completa
    const host = $('screenMode') || document.body;
    let o = $('v553Launch');
    if (!o) {
      o = document.createElement('section');
      o.id = 'v553Launch';
      o.className = 'v553-launch';
    }
    if (o.parentNode !== host) host.appendChild(o);

    o.innerHTML = `<div>
      <small>✨ NUEVO EN LA FIESTA</small>
      <span>${icon}</span>
      <h2>${title}</h2>
      <p>${sub}</p>
      <em>📱 Entra a 🎉 Mi Fiesta en tu celular</em>
    </div>`;
    o.hidden = false;
    showing = true;

    setTimeout(() => {
      o.hidden = true;
      showing = false;
      setTimeout(screenShow, 600); // siguiente de la cola
    }, 10000);
  }

  /* ---------- Ciclo principal ---------- */
  let ticks = 0;

  async function tick() {
    wrapSave();

    // Pantalla: lee cada 4 s. Invitados: respaldo cada 30 s (el realtime hace el resto)
    const every = isScreen ? 2 : 15;
    if (ticks++ % every === 0) await poll();

    const news = fresh();
    if (news.length) {
      if (isScreen) {
        queue.push(...news);
        screenShow();
      } else if (!api().isDj?.()) {
        guestToast(news[news.length - 1]);
      }
    }
    paintBadges();
  }

  function start() {
    const content = $('mobileQuickContent');
    if (content) {
      new MutationObserver(() => setTimeout(paintBadges, 0))
        .observe(content, { childList: true });
    }
    tick();
    setInterval(tick, 2000);
  }

  document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', start)
    : start();
})();
