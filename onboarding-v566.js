'use strict';
/* =====================================================================
   V5.66 · NUEVA SECUENCIA DE ENTRADA
   1) 🎉 ¿A qué evento vienes?  → si hay un solo evento activo, entra solo.
   2) 👋 ¿Cómo te llamamos?     → nombre opcional. Si no lo pone, recibe
                                  un nombre divertido (🎲 puede cambiarlo).
   3) ✨ Hub del invitado        → saluda por su nombre ("Hola, Batman 👋").
   V5.66.1 · 50 nombres divertidos, ÚNICOS por evento (reserva en Supabase:
            claim_funny_name_v5661). Requiere v5661_nombres_unicos.sql.
   No modifica app.js.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const api = () => window.PIDE_TU_TEMA_EXPRESS || {};
  const db = () => window.__PTT_DB;
  const ev = () => window.PIDE_TU_TEMA_BRIDGE?.getEventId?.() || null;
  const me = () => window.PIDE_TU_TEMA_BRIDGE?.getVisitorToken?.() || null;
  const isDj = () => !!api().isDj?.();
  const params = new URLSearchParams(location.search);
  const isScreen = params.get('modo') === 'pantalla';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // 50 nombres divertidos (edítalos libremente; máx. 30 caracteres c/u)
  const FUNNY = [
    '😎 El Sexy Incógnito', '🦇 Batman', '🦸 Superman', '🕷️ Spiderman', '🦸‍♀️ Mujer Maravilla',
    '🕺 Rey de la Pista', '💃 Reina del Perreo', '🥷 Ninja Fiestero', '🦄 Unicornio Bailarín', '🕶️ Agente Secreto',
    '🍕 Pizza Sabrosa', '🦖 Dino Bailador', '🎤 Cantante de Ducha', '🍹 Pisco Sour', '👑 Príncipe Misterioso',
    '👸 Princesa del Ritmo', '🐔 Pollito Fiestero', '🌮 Taco Loco', '🧙 Mago del Ritmo', '🐼 Panda Fiestero',
    '🚀 Astronauta Perdido', '🦊 Zorro Elegante', '🍟 Papa Frita', '🌶️ Ají Picante', '🥑 Palta Feliz',
    '🦩 Flamenco Fashion', '🐧 Pingüino Cumbiero', '🦁 León de la Pista', '🐙 Pulpo Abrazador', '🦥 Perezoso Bailarín',
    '🤠 Vaquero Urbano', '🧛 Conde Fiestula', '👽 Marciano Fiestero', '🤖 Robot Bailarín', '🧜 Sirena Misteriosa',
    '🏴‍☠️ Pirata del Ritmo', '🎩 Caballero Elegante', '💎 Diamante Brillante', '🌟 Estrella Fugaz', '🔥 Fuego Cruzado',
    '⚡ Rayo Veloz', '🎸 Rockero Retirado', '🥁 Tambor Loco', '🍰 Torta Golosa', '🍦 Helado Derretido',
    '🍾 Champaña Burbujas', '🎯 Tirador Certero', '🧃 Jugo de Fiesta', '🛸 Ovni Misterioso', '🏆 Campeón del Baile'
  ];

  const shuffled = (avoid = '') => FUNNY.filter(n => n !== avoid).sort(() => Math.random() - 0.5);
  const localRandom = (avoid = '') => shuffled(avoid)[0];

  // Pide al servidor un nombre que nadie más use en este evento
  async function claimName(reroll, avoid = '') {
    try {
      const { data, error } = await db().rpc('claim_funny_name_v5661', {
        p_event_id: ev(), p_visitor_id: me(), p_candidates: shuffled(avoid), p_reroll: !!reroll
      });
      if (error || !data?.ok || !data.name) throw new Error(error?.message || data?.error || 'sin nombre');
      return data.name;
    } catch (e) {
      console.warn('V5.66.1: reserva no disponible, nombre local:', e?.message);
      return localRandom(avoid);
    }
  }

  async function releaseName() {
    try { await db().rpc('release_funny_name_v5661', { p_event_id: ev(), p_visitor_id: me() }); } catch {}
  }

  const doneKey = () => `ptt_v566_named:${ev()}`;
  const currentName = () => api().getGuestName?.() || '';

  /* =================== 1) SALTAR SELECCIÓN DE EVENTO =================== */
  function autoEnterSingleEvent() {
    const list = $('publicEventList');
    const landing = $('publicEventLanding');
    if (!list || !landing || landing.hidden) return;
    if (sessionStorage.getItem('ptt_v566_autoentered')) return;
    const buttons = list.querySelectorAll('[data-public-event]');
    if (buttons.length === 1) {
      sessionStorage.setItem('ptt_v566_autoentered', '1');
      buttons[0].click();
    }
  }

  /* =================== 2) PANTALLA DE NOMBRE =================== */
  function saveName(name) {
    const input = $('guestNickname');
    const btn = $('saveGuestNickname');
    if (input && btn) {
      input.value = name.slice(0, 30);
      btn.click(); // identidad existente: localStorage + Supabase
    } else {
      console.warn('V5.66: no se encontró el formulario de identidad.');
    }
    localStorage.setItem(doneKey(), '1');
  }

  function closeOverlay() {
    $('v566Overlay')?.remove();
    document.body.classList.remove('v566-open');
    setTimeout(() => {
      const sheet = $('mobileQuickSheet');
      if (!sheet || sheet.hidden) $('mobileContextAction')?.click();
      else window.PIDE_TU_TEMA_PAINT_HUB?.();
      paintHello();
    }, 150);
  }

  function showOverlay(edit = false) {
    if ($('v566Overlay')) return;
    const eventName = ($('eventName')?.textContent || 'la fiesta').replace('✨', '').trim();
    const o = document.createElement('section');
    o.id = 'v566Overlay';
    o.className = 'v566-overlay';
    o.innerHTML = `
      <div class="v566-card">
        <small>🎉 ${esc(eventName)}</small>
        <h1>¿Cómo te llamamos<br>en la fiesta?</h1>
        <p>Así aparecerás en tus canciones, saludos y en la pantalla.</p>
        <input id="v566Name" maxlength="30" autocomplete="nickname" placeholder="Tu nombre o apodo" value="${edit ? esc(currentName()) : ''}">
        <button type="button" class="primary v566-go" data-v566-go>🎉 ENTRAR A LA FIESTA</button>
        <button type="button" class="v566-skip" data-v566-skip>Prefiero no decirlo 🙈</button>
      </div>`;
    document.body.appendChild(o);
    document.body.classList.add('v566-open');

    const input = $('v566Name');
    setTimeout(() => input?.focus(), 250);

    const go = o.querySelector('[data-v566-go]');
    go.onclick = async () => {
      const name = input.value.trim();
      if (!name) { incognito(false); return; }
      await releaseName(); // libera un nombre divertido reservado antes
      saveName(name);
      closeOverlay();
    };
    input.onkeydown = e => { if (e.key === 'Enter') go.click(); };
    o.querySelector('[data-v566-skip]').onclick = () => incognito(false);
  }

  async function incognito(reroll, previous = '') {
    const card = $('v566Overlay')?.querySelector('.v566-card');
    if (!card) return;
    card.innerHTML = `<small>🕶️ MODO INCÓGNITO</small><h1>Buscando tu nombre secreto…</h1><div class="v566-funny v566-loading">🎲</div>`;
    const name = await claimName(reroll, previous);
    reveal(name);
  }

  function reveal(name) {
    const card = $('v566Overlay')?.querySelector('.v566-card');
    if (!card) return;
    card.innerHTML = `
      <small>🕶️ MODO INCÓGNITO</small>
      <h1>Esta noche serás…</h1>
      <div class="v566-funny">${esc(name)}</div>
      <p>Nombre único en esta fiesta. ¡Nadie sabrá que eres tú! 🤫</p>
      <button type="button" class="primary v566-go" data-v566-ok>🎉 ¡ME GUSTA, ENTRAR!</button>
      <button type="button" class="v566-skip" data-v566-again>🎲 Darme otro nombre</button>
      <button type="button" class="v566-skip" data-v566-back>✍️ Mejor escribo mi nombre</button>`;
    try { navigator.vibrate?.(40); } catch {}
    card.querySelector('[data-v566-ok]').onclick = () => { saveName(name); closeOverlay(); };
    card.querySelector('[data-v566-again]').onclick = () => incognito(true, name);
    card.querySelector('[data-v566-back]').onclick = () => { $('v566Overlay')?.remove(); showOverlay(false); };
  }

  function needsName() {
    if (isScreen || isDj() || !ev()) return false;
    if (localStorage.getItem(doneKey())) return false;
    if (currentName()) { localStorage.setItem(doneKey(), '1'); return false; }
    return true;
  }

  /* =================== 3) SALUDO EN EL HUB =================== */
  function paintHello() {
    const grid = document.querySelector('#mobileQuickContent .v549-hub-grid');
    if (!grid) return;
    const name = currentName();
    let h = $('v566Hello');
    if (!name) { h?.remove(); return; }
    if (!h) {
      h = document.createElement('div');
      h.id = 'v566Hello';
      h.className = 'v566-hello';
      grid.before(h);
    }
    h.innerHTML = `<span>Hola, <b>${esc(name)}</b> 👋</span><button type="button" data-v566-edit>✏️ Cambiar</button>`;
    h.querySelector('[data-v566-edit]').onclick = () => {
      $('mobileQuickSheet')?.setAttribute('hidden', '');
      $('mobileQuickBackdrop')?.setAttribute('hidden', '');
      showOverlay(true);
    };
  }

  /* =================== CICLO =================== */
  function start() {
    const content = $('mobileQuickContent');
    if (content) new MutationObserver(() => setTimeout(paintHello, 0)).observe(content, { childList: true });

    const t = setInterval(() => {
      autoEnterSingleEvent();
      if (needsName()) showOverlay(false);
    }, 600);
    setTimeout(() => clearInterval(t), 20000);
    setInterval(paintHello, 3000);
  }

  document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', start)
    : start();
})();
