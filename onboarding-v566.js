'use strict';
/* =====================================================================
   V5.66 · NUEVA SECUENCIA DE ENTRADA
   1) 🎉 ¿A qué evento vienes?  → si hay un solo evento activo, entra solo.
   2) 👋 ¿Cómo te llamamos?     → nombre opcional. Si no lo pone, recibe
                                  un nombre divertido (🎲 puede cambiarlo).
   3) ✨ Hub del invitado        → saluda por su nombre ("Hola, Batman 👋").
   La barra inferior se mantiene. Usa la identidad existente
   (saveGuestIdentity) → sin cambios en app.js ni en la base de datos.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const api = () => window.PIDE_TU_TEMA_EXPRESS || {};
  const ev = () => window.PIDE_TU_TEMA_BRIDGE?.getEventId?.() || null;
  const isDj = () => !!api().isDj?.();
  const params = new URLSearchParams(location.search);
  const isScreen = params.get('modo') === 'pantalla';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Nombres divertidos (edítalos libremente)
  const FUNNY = [
    '😎 El Sexy Incógnito', '🔥 Seductor 69', '🦇 Batman', '🦸 Superman',
    '🕺 Rey de la Pista', '💃 Reina del Perreo', '🥷 Ninja Fiestero', '🦄 Unicornio Bailarín',
    '🕶️ Agente Secreto', '🍕 Pizza Sabrosa', '🦖 Dino Bailador', '🎤 Cantante en la Ducha',
    '🍹 Pisco Sour', '👑 Príncipe Misterioso', '🐔 Pollito Fiestero', '🌮 Taco Loco',
    '🧙 Mago del Ritmo', '🐼 Panda Fiestero', '🚀 Astronauta Perdido', '🦊 Zorro Elegante'
  ];
  const randomName = (avoid = '') => {
    const list = FUNNY.filter(n => n !== avoid);
    return list[Math.floor(Math.random() * list.length)];
  };

  const doneKey = () => `ptt_v566_named:${ev()}`;
  const currentName = () => api().getGuestName?.() || '';

  /* =================== 1) SALTAR SELECCIÓN DE EVENTO =================== */
  function autoEnterSingleEvent() {
    const list = $('publicEventList');
    const landing = $('publicEventLanding');
    if (!list || !landing || landing.hidden) return;
    if (sessionStorage.getItem('ptt_v566_autoentered')) return; // solo una vez por sesión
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
      btn.click(); // guarda en localStorage + Supabase con la identidad existente
    } else {
      console.warn('V5.66: no se encontró el formulario de identidad.');
    }
    localStorage.setItem(doneKey(), '1');
  }

  function closeOverlay() {
    $('v566Overlay')?.remove();
    document.body.classList.remove('v566-open');
    // Mostrar el Hub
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

    o.querySelector('[data-v566-go]').onclick = () => {
      const name = input.value.trim();
      if (!name) { reveal(randomName()); return; }
      saveName(name);
      closeOverlay();
    };
    input.onkeydown = e => { if (e.key === 'Enter') o.querySelector('[data-v566-go]').click(); };
    o.querySelector('[data-v566-skip]').onclick = () => reveal(randomName());
  }

  function reveal(name) {
    const card = $('v566Overlay')?.querySelector('.v566-card');
    if (!card) return;
    card.innerHTML = `
      <small>🕶️ MODO INCÓGNITO</small>
      <h1>Esta noche serás…</h1>
      <div class="v566-funny">${esc(name)}</div>
      <p>Así aparecerás en la fiesta. ¡Nadie sabrá que eres tú! 🤫</p>
      <button type="button" class="primary v566-go" data-v566-ok>🎉 ¡ME GUSTA, ENTRAR!</button>
      <button type="button" class="v566-skip" data-v566-again>🎲 Darme otro nombre</button>
      <button type="button" class="v566-skip" data-v566-back>✍️ Mejor escribo mi nombre</button>`;
    try { navigator.vibrate?.(40); } catch {}
    card.querySelector('[data-v566-ok]').onclick = () => { saveName(name); closeOverlay(); };
    card.querySelector('[data-v566-again]').onclick = () => reveal(randomName(name));
    card.querySelector('[data-v566-back]').onclick = () => { $('v566Overlay')?.remove(); showOverlay(false); };
  }

  function needsName() {
    if (isScreen || isDj() || !ev()) return false;
    if (localStorage.getItem(doneKey())) return false;
    if (currentName()) { localStorage.setItem(doneKey(), '1'); return false; } // ya tenía nombre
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
    setTimeout(() => clearInterval(t), 20000); // solo durante la entrada
    setInterval(paintHello, 3000);
  }

  document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', start)
    : start();
})();
