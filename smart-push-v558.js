'use strict';
/* =====================================================================
   V5.58 · AVISOS INTELIGENTES
   Invitado:
   - 🔔 Activación en el momento justo (tras su primera participación).
   - 🔔 Acceso "Avisos" en el Hub mientras no estén activos.
   DJ (envía Push con la función existente send-event-push):
   - 📺 "¡Saliste en pantalla!" al invitado cuando proyectas su contenido.
   - ✨ "Nuevo en la fiesta" a todos cuando se lanza una opción (V5.53 / Guion).
   - 🛡️ Antispam: 1 Push automático cada 5 min por invitado y 1 masivo cada 5 min.
   No modifica app.js ni la base de datos.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const api = () => window.PIDE_TU_TEMA_EXPRESS || {};
  const inbox = () => window.PIDE_TU_TEMA_INBOX || {};
  const isScreen = new URLSearchParams(location.search).get('modo') === 'pantalla';
  const isDj = () => !!api().isDj?.();
  const LIMIT_MS = 5 * 60 * 1000;

  const LABELS = {
    request: '🎵 Pedir canción', photo: '📸 Foto del Momento', video: '🎥 Video del Momento',
    voice: '🎙️ Mensaje de voz', greeting: '💌 Saludos', dedication: '💞 Dedicatorias',
    karaoke: '🎤 Karaoke', games: '🎮 Juegos', ranking: '🔥 Ranking', rating: '⭐ Califica al DJ'
  };
  const KIND_TEXT = { photo: 'Tu foto', video: 'Tu video', greeting: 'Tu saludo', dedication: 'Tu dedicatoria' };

  /* =================== ENVÍO DE PUSH (DJ) =================== */
  async function sendPush(body) {
    const db = window.__PTT_DB;
    const ev = inbox().eventId?.() || window.PIDE_TU_TEMA_BRIDGE?.getEventId?.();
    if (!db || !ev) return;
    const { data: s } = await db.auth.getSession();
    const token = s?.session?.access_token;
    if (!token) return;
    const call = b => db.functions.invoke('send-event-push', {
      headers: { Authorization: `Bearer ${token}` },
      body: { event_id: ev, priority: 'general', duration_seconds: 10, sound_enabled: true, ...b }
    });
    let { data, error } = await call(body);
    if (error || data?.ok === false) {
      // Respaldo: si el servidor no acepta el tipo, reintenta sin notification_type
      const { notification_type, ...rest } = body;
      ({ data, error } = await call(rest));
    }
    if (error || data?.ok === false) console.warn('V5.58 Push:', data?.error || error?.message);
    return data;
  }

  const lastByVisitor = new Map();
  let lastBroadcast = 0;

  /* ---------- 📺 ¡Saliste en pantalla! ---------- */
  function visitorOf(kind, id) {
    const p = inbox().pending?.() || {};
    const map = { photo: p.photos, greeting: p.greetings, dedication: p.dedications };
    return (map[kind] || []).find(x => String(x.id) === String(id))?.visitor_id || null;
  }

  window.addEventListener('click', e => {
    const b = e.target.closest('[data-v554="project"]');
    if (!b || !isDj() || window.__V5582) return;
    const kind = b.dataset.k;
    const v = visitorOf(kind, b.dataset.id); // se lee antes de que la bandeja se refresque
    if (!v) return;
    const last = lastByVisitor.get(v) || 0;
    if (Date.now() - last < LIMIT_MS) return; // antispam por invitado
    lastByVisitor.set(v, Date.now());
    setTimeout(() => sendPush({
      target_visitor_id: v,
      notification_type: 'on_screen',
      title: '📺 ¡Saliste en pantalla!',
      message: `${KIND_TEXT[kind] || 'Tu contenido'} está en la pantalla ahora mismo. ¡Mira! 👀`,
      priority: 'important'
    }).catch(err => console.warn('V5.58:', err?.message)), 1500);
  }, true);

  /* ---------- ✨ Nuevo en la fiesta (masivo) ---------- */
  const announced = new Set();
  let primed = false;
  let pending = [];

  function watchLaunches() {
    const l = api().getHubOptions?.()?.launched || {};
    for (const [key, ts] of Object.entries(l)) {
      const id = `${key}@${ts}`;
      if (announced.has(id)) continue;
      announced.add(id);
      if (primed && LABELS[key]) pending.push(key);
    }
    primed = true;

    if (!pending.length || Date.now() - lastBroadcast < LIMIT_MS) return;
    const keys = [...new Set(pending)];
    pending = [];
    lastBroadcast = Date.now();
    const names = keys.map(k => LABELS[k]).join(' · ');
    sendPush({
      notification_type: 'option_launch',
      title: '✨ ¡Nuevo en la fiesta!',
      message: `Ya puedes participar: ${names}. Entra a 🎉 Mi Fiesta.`
    }).catch(err => console.warn('V5.58:', err?.message));
  }

  /* =================== INVITADO: ACTIVAR AVISOS =================== */
  const pushOn = () => 'Notification' in window && Notification.permission === 'granted' &&
    !$('enablePartyPush')?.offsetParent; // botón "Activar" oculto = suscripción activa
  const blocked = () => 'Notification' in window && Notification.permission === 'denied';
  const askedKey = () => `ptt_v558_asked:${window.PIDE_TU_TEMA_BRIDGE?.getEventId?.() || 'ev'}`;

  function activate() {
    $('mobileQuickSheet')?.setAttribute('hidden', '');
    $('mobileQuickBackdrop')?.setAttribute('hidden', '');
    $('mobileBottomNav')?.classList.remove('sheet-open');
    const btn = $('enablePartyPush');
    const ios = $('showIosPushGuide');
    if (ios && !ios.hidden) { ios.click(); return; }       // iPhone: guía de instalación
    if (btn && !btn.hidden) { btn.click(); return; }       // Android / navegador
    $('partyPushCard')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // 1) Después de la primera participación exitosa
  function offerAfterSuccess() {
    if (isDj() || isScreen || pushOn() || blocked()) return;
    if (localStorage.getItem(askedKey())) return;
    const box = $('mobileQuickContent')?.querySelector('.v551-success');
    if (!box || box.querySelector('.v558-offer')) return;
    localStorage.setItem(askedKey(), '1');
    const offer = document.createElement('div');
    offer.className = 'v558-offer';
    offer.innerHTML = `
      <b>🔔 ¿Te aviso cuando salgas en pantalla?</b>
      <small>Y cuando suene tu canción o haya algo nuevo en la fiesta.</small>
      <button type="button" class="primary" data-v558-on>🔔 SÍ, AVÍSAME</button>`;
    box.prepend(offer);
    offer.querySelector('[data-v558-on]').onclick = activate;
  }

  // 2) Acceso 🔔 en el Hub mientras no estén activos
  function paintHubButton() {
    const grid = document.querySelector('.v549-hub-grid');
    if (!grid) return;
    let b = grid.querySelector('[data-v549-action="push"]');
    if (isDj() || pushOn()) { b?.remove(); return; }
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.dataset.v549Action = 'push';
      b.className = 'v558-hub';
      grid.appendChild(b);
    }
    b.innerHTML = blocked()
      ? '<span>🔕</span><strong>Avisos bloqueados</strong><small>Actívalos en la configuración del navegador</small>'
      : '<span>🔔</span><strong>Activar avisos</strong><small>Entérate cuando salgas en pantalla</small>';
  }

  window.addEventListener('click', e => {
    if (!e.target.closest('.v549-hub-grid [data-v549-action="push"]')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (blocked()) { $('partyPushCard')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); closeSheet(); return; }
    activate();
  }, true);

  function closeSheet() {
    $('mobileQuickSheet')?.setAttribute('hidden', '');
    $('mobileQuickBackdrop')?.setAttribute('hidden', '');
    $('mobileBottomNav')?.classList.remove('sheet-open');
  }

  /* =================== CICLO =================== */
  function start() {
    const content = $('mobileQuickContent');
    if (content) {
      new MutationObserver(() => setTimeout(() => { paintHubButton(); offerAfterSuccess(); }, 0))
        .observe(content, { childList: true, subtree: true });
    }
    setInterval(() => {
      if (isDj()) watchLaunches();
      else if (!isScreen) paintHubButton();
    }, 3000);
  }

  document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', start)
    : start();
})();
