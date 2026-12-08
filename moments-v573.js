'use strict';
/* =====================================================================
   V5.73 · Foto grupal 📸, Liga/corbata 💋 y Postre 🍰 con su propio efecto
   V5.72 · Cada momento tiene su efecto (🌹 pétalos, 💃 vals, 🪩 hora loca…)
   V5.71 · ⏰ MOMENTOS CLAVE DE LA NOCHE
   - Plantillas: Matrimonio, Cumpleaños, Titulación (textos editables).
   - Aviso previo automático N minutos antes (por defecto 5, editable).
   - A la hora: el Panel DJ pregunta "¿Es momento del vals?" →
     [▶ ¡AHORA!] [+5'] [+15'] [Saltar]  (modo Confirmar, por defecto)
     o sale solo (modo Automático).
   - Acción extra opcional: abrir 📸 Foto del momento o 🍰 Modo Postre.
   - Envía usando el formulario existente de 📣 Avisos del DJ, así el
     invitado recibe Push + pirotecnia (V5.70) + Pantalla Fiesta.
   - Se guarda en events.hub_options.moments.
   Requiere el Panel DJ abierto. No modifica app.js ni la base de datos.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const api = () => window.PIDE_TU_TEMA_EXPRESS || {};
  const isDj = () => !!api().isDj?.();
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const uid = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* ---------- Plantillas ---------- */
  const T = (icon, name, pre, now, extra = '', fx = 'fireworks') => ({ icon, name, pre, now, extra, fx });
  const TEMPLATES = {
    wedding: ['💍 Matrimonio', [
      T('🚪', 'Entrada de los novios', '🚪 En {n} minutos entran los novios. ¡Prepárense para recibirlos!', '🚪 ¡Llegan los novios! Todos de pie y a aplaudir 👏', '', 'petals'),
      T('💍', 'Vals de los novios', '💍 En {n} minutos, el vals de los novios. ¡Acérquense a la pista!', '💍 ¡Ahora! Todos a la pista para el vals 🎉', 'photo', 'waltz'),
      T('🥂', 'Brindis', '🥂 En {n} minutos el brindis. ¡Tengan su copa lista!', '🥂 ¡Es el momento del brindis! Copas arriba 🍾', '', 'toast'),
      T('🎂', 'Torta', '🎂 En {n} minutos partimos la torta. ¡No se lo pierdan!', '🎂 ¡Ahora la torta! Acérquense 📸', 'photo', 'cake'),
      T('💐', 'Lanzamiento del ramo', '💐 En {n} minutos el lanzamiento del ramo. ¡Solteras a la pista!', '💐 ¡Solteras a la pista! Se lanza el ramo 🎉', '', 'petals'),
      T('👔', 'Liga / corbata', '👔 En {n} minutos la liga. ¡Solteros atentos!', '👔 ¡Solteros a la pista! 🎉', '', 'sexy'),
      T('🔥', 'Hora loca', '🔥 En {n} minutos… ¡HORA LOCA! Prepárense', '🔥 ¡HORA LOCA! Todos a la pista 🎭🎉', '', 'crazy'),
      T('🎶', 'Última canción', '🎶 En {n} minutos la última canción de la noche', '🎶 ¡Última canción! Todos a despedir la fiesta 💃🕺', '', 'stars')
    ]],
    birthday: ['🎂 Cumpleaños', [
      T('🎉', 'Llegada del festejado', '🎉 En {n} minutos llega el festejado. ¡Prepárense!', '🎉 ¡Llegó! Todos a aplaudir 👏'),
      T('🎂', 'Cumpleaños feliz', '🎂 En {n} minutos cantamos el cumpleaños feliz. ¡Acérquense!', '🎂 ¡Ahora! Todos a cantar el cumpleaños feliz 🎶', 'photo', 'cake'),
      T('🥂', 'Brindis', '🥂 En {n} minutos el brindis. ¡Copa en mano!', '🥂 ¡Brindis por el festejado! 🍾', '', 'toast'),
      T('📸', 'Foto grupal', '📸 En {n} minutos la foto grupal. ¡Vengan todos!', '📸 ¡Foto grupal ahora! Todos frente a la pista', 'photo', 'camera'),
      T('🍰', 'Postre', '🍰 En {n} minutos llega el postre y la ronda de risas', '🍰 ¡Llegó el postre! Reaccionen a las fotos 😂', 'dessert', 'dessert'),
      T('🔥', 'Hora loca', '🔥 En {n} minutos… ¡HORA LOCA!', '🔥 ¡HORA LOCA! Todos a la pista 🎭🎉', '', 'crazy'),
      T('🎶', 'Última canción', '🎶 En {n} minutos la última canción', '🎶 ¡Última canción! A despedir la fiesta 💃🕺', '', 'stars')
    ]],
    graduation: ['🎓 Titulación', [
      T('🎓', 'Entrega / reconocimiento', '🎓 En {n} minutos la entrega. ¡Acérquense!', '🎓 ¡Comienza la entrega! Atención todos 👏', '', 'caps'),
      T('🥂', 'Brindis', '🥂 En {n} minutos el brindis por los titulados', '🥂 ¡Brindis por los titulados! 🍾', '', 'toast'),
      T('📸', 'Foto de generación', '📸 En {n} minutos la foto de generación', '📸 ¡Foto de generación ahora! 🎓', 'photo', 'camera'),
      T('🔥', 'Hora loca', '🔥 En {n} minutos… ¡HORA LOCA!', '🔥 ¡HORA LOCA! 🎭🎉', '', 'crazy'),
      T('🎶', 'Última canción', '🎶 En {n} minutos la última canción', '🎶 ¡Última canción! 💃🕺', '', 'stars')
    ]]
  };
  const FIX = [[/liga|corbata/i, 'sexy'], [/foto grupal|foto de generaci/i, 'camera'], [/postre/i, 'dessert']];
  const fxOf = m => {
    if (!m.fxManual) for (const [re, fx] of FIX) if (re.test(m.name || '')) return fx;
    return m.fx || window.PIDE_TU_TEMA_FX_GUESS?.(`${m.name} ${m.now}`) || 'fireworks';
  };
  const withFx = (text, fx) => window.PIDE_TU_TEMA_FX_MARK ? window.PIDE_TU_TEMA_FX_MARK(text, fx) : text;
  const FX_LABELS = () => window.PIDE_TU_TEMA_FX_THEMES || { fireworks: '🎆 Pirotecnia' };
  const EXTRAS = { '': 'Sin acción extra', photo: '📸 Abrir Foto del momento', dessert: '🍰 Iniciar Modo Postre' };

  /* ---------- Datos (hub_options.moments) ---------- */
  const data = () => ({ lead: 5, items: [], ...(api().getHubOptions?.()?.moments || {}) });

  // Guardado seguro: ningún otro panel borra claves que no envía
  function wrapSave() {
    const x = api();
    if (!x.saveHubOptions || x.saveHubOptions.__v571) return;
    const original = x.saveHubOptions;
    const wrapped = async function (next) {
      const prev = x.getHubOptions?.() || {};
      return original.call(x, { ...prev, ...next });
    };
    Object.assign(wrapped, original);
    wrapped.__v571 = true;
    x.saveHubOptions = wrapped;
  }

  let saving = Promise.resolve();
  function save(patch) {
    wrapSave();
    saving = saving.then(async () => {
      const cur = api().getHubOptions?.() || {};
      await api().saveHubOptions({ ...cur, moments: { ...data(), ...patch }, updated_at: new Date().toISOString() });
    }).catch(e => note(e?.message || 'No se pudo guardar.'));
    return saving;
  }
  const setItems = items => save({ items });
  const updItem = (id, p) => setItems(data().items.map(m => m.id === id ? { ...m, ...p } : m));

  /* ---------- Hora ---------- */
  function atFromHHMM(hhmm) {
    if (!/^\d{2}:\d{2}$/.test(hhmm || '')) return null;
    const [h, m] = hhmm.split(':').map(Number);
    const d = new Date(); d.setHours(h, m, 0, 0);
    if (d.getTime() < Date.now() - 2 * 3600 * 1000) d.setDate(d.getDate() + 1); // pasada la medianoche
    return d.toISOString();
  }
  const hhmm = iso => iso ? new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
  const fill = (txt, lead) => String(txt || '').replaceAll('{n}', lead);

  /* ---------- Envío usando el formulario de Avisos del DJ ---------- */
  let sendQueue = Promise.resolve();
  function sendAnnouncement(text, priority, fx) {
    sendQueue = sendQueue.then(async () => {
      const msg = $('announcementMessage'), pr = $('announcementPriority'),
        du = $('announcementDuration'), snd = $('announcementSound'), btn = $('sendAnnouncement');
      if (!msg || !btn) throw new Error('No encontré el panel 📣 Avisos del DJ.');
      for (let i = 0; i < 40 && btn.disabled; i++) await wait(250);
      const keep = { m: msg.value, p: pr?.value, d: du?.value, s: snd?.checked };
      msg.value = withFx(text, fx);
      if (pr) pr.value = priority;
      if (du) du.value = '20';
      if (snd) snd.checked = true;
      btn.click();
      await wait(300);
      for (let i = 0; i < 60 && btn.disabled; i++) await wait(250); // espera fin del envío
      if (pr && keep.p) pr.value = keep.p;
      if (du && keep.d) du.value = keep.d;
      if (snd) snd.checked = keep.s;
      if (!msg.value) msg.value = keep.m || '';
    }).catch(e => note(e?.message));
    return sendQueue;
  }

  function runExtra(extra) {
    if (extra === 'photo') document.querySelector('[data-social-start="photo"]')?.click();
    if (extra === 'dessert') {
      const b = document.querySelector('[data-v564-start]');
      if (b && !b.hidden) b.click();
    }
  }

  async function fireNow(m) {
    hidePrompt(m.id);
    await updItem(m.id, { nowDone: true, preDone: true });
    await sendAnnouncement(fill(m.now, data().lead), 'urgent', fxOf(m));
    runExtra(m.extra);
    note(`✅ ${m.icon} ${m.name}: aviso enviado.`);
    render();
  }

  async function snooze(m, min) {
    hidePrompt(m.id);
    const at = new Date(Math.max(Date.now(), Date.parse(m.at)) + min * 60000).toISOString();
    await updItem(m.id, { at, preDone: m.preDone && Date.now() >= Date.parse(m.at) - data().lead * 60000 });
    note(`⏰ ${m.icon} ${m.name} movido a las ${hhmm(at)}.`);
    render();
  }

  /* ---------- Aviso en el Panel DJ ---------- */
  let audio = null;
  function ding() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      [880, 1175, 880].forEach((f, i) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = f; g.gain.value = .12;
        g.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + i * .25 + .22);
        o.connect(g).connect(audio.destination);
        o.start(audio.currentTime + i * .25); o.stop(audio.currentTime + i * .25 + .24);
      });
    } catch {}
  }

  function showPrompt(m) {
    if ($('v571P_' + m.id)) return;
    let box = $('v571Prompts');
    if (!box) { box = document.createElement('div'); box.id = 'v571Prompts'; box.className = 'v571-prompts'; document.body.appendChild(box); }
    const p = document.createElement('section');
    p.id = 'v571P_' + m.id;
    p.className = 'v571-prompt';
    p.innerHTML = `
      <b>${esc(m.icon)} ¿Es momento de: ${esc(m.name)}?</b>
      <small>Programado ${hhmm(m.at)} · “${esc(fill(m.now, data().lead))}”</small>
      <div>
        <button type="button" class="primary" data-a="now">▶ ¡AHORA!</button>
        <button type="button" data-a="5">+5'</button>
        <button type="button" data-a="15">+15'</button>
        <button type="button" data-a="skip">Saltar</button>
      </div>`;
    p.onclick = async e => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (!a) return;
      const cur = data().items.find(x => x.id === m.id) || m;
      if (a === 'now') fireNow(cur);
      else if (a === 'skip') { hidePrompt(m.id); await updItem(m.id, { nowDone: true, skipped: true }); render(); }
      else snooze(cur, Number(a));
    };
    box.appendChild(p);
    ding();
    try { navigator.vibrate?.([200, 100, 200]); } catch {}
  }
  const hidePrompt = id => $('v571P_' + id)?.remove();

  /* ---------- Motor ---------- */
  const busy = new Set();
  async function tick() {
    const { lead, items } = data();
    const now = Date.now();
    for (const m of items) {
      if (!m.at || m.nowDone || busy.has(m.id)) { if (m.nowDone) hidePrompt(m.id); continue; }
      const at = Date.parse(m.at);
      if (now > at + 45 * 60000) continue;                 // muy atrasado: queda como pendiente
      busy.add(m.id);
      try {
        if (!m.preDone && m.pre && now >= at - lead * 60000 && now < at) {
          await updItem(m.id, { preDone: true });
          await sendAnnouncement(fill(m.pre, lead), 'important', fxOf(m));
          note(`📣 Aviso previo enviado: ${m.icon} ${m.name}`);
        } else if (now >= at) {
          if (m.mode === 'auto') await fireNow(m);
          else showPrompt(m);
        }
      } finally { busy.delete(m.id); }
    }
    paintStatus();
  }

  /* ---------- Panel ---------- */
  function note(t) { const n = $('v571Notice'); if (n) n.textContent = t || ''; }

  function status(m) {
    if (m.skipped) return '⏭️ Saltado';
    if (m.nowDone) return '✅ Enviado';
    if (!m.at) return '⚪ Sin hora';
    const diff = Date.parse(m.at) - Date.now();
    if (diff <= 0) return m.mode === 'auto' ? '📣 Enviando…' : '🔔 ¡Esperando tu OK!';
    const min = Math.ceil(diff / 60000);
    if (m.preDone) return `📣 Previo enviado · en ${min}'`;
    return min > 90 ? `⏳ ${hhmm(m.at)}` : `⏳ en ${min}'`;
  }

  function paintStatus() {
    data().items.forEach(m => { const s = $('v571S_' + m.id); if (s) s.textContent = status(m); });
  }

  function render() {
    const sec = $('v571Panel');
    if (!sec) return;
    const { lead, items } = data();
    const list = items.slice().sort((a, b) => (a.at || '9').localeCompare(b.at || '9'));
    sec.querySelector('[data-v571-lead]').value = lead;
    sec.querySelector('#v571List').innerHTML = list.length ? list.map(m => `
      <article class="v571-item ${m.nowDone ? 'done' : ''}" data-id="${m.id}">
        <header>
          <input class="v571-icon" maxlength="4" value="${esc(m.icon)}" data-f="icon">
          <input class="v571-name" maxlength="40" value="${esc(m.name)}" data-f="name">
          <input type="time" value="${hhmm(m.at)}" data-f="at">
          <em id="v571S_${m.id}">${status(m)}</em>
        </header>
        <div class="v571-actions">
          <button type="button" class="primary" data-act="now">▶ Ahora</button>
          <button type="button" data-act="5">+5'</button>
          <button type="button" data-act="reset" title="Volver a programar">↺</button>
          <button type="button" data-act="edit">✏️</button>
          <button type="button" class="danger" data-act="del">✖</button>
        </div>
        <div class="v571-edit" hidden>
          <label>📣 Aviso previo ({n} = minutos)<input maxlength="200" value="${esc(m.pre)}" data-f="pre"></label>
          <label>🔥 Aviso “¡Ahora!”<input maxlength="200" value="${esc(m.now)}" data-f="now"></label>
          <div class="v571-row">
            <label>Envío<select data-f="mode">
              <option value="confirm" ${m.mode !== 'auto' ? 'selected' : ''}>Confirmar (recomendado)</option>
              <option value="auto" ${m.mode === 'auto' ? 'selected' : ''}>Automático</option>
            </select></label>
            <label>Efecto<select data-f="fx">${Object.entries(FX_LABELS()).map(([k, v]) => `<option value="${k}" ${fxOf(m) === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
            <label>Acción extra<select data-f="extra">${Object.entries(EXTRAS).map(([k, v]) => `<option value="${k}" ${m.extra === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          </div>
        </div>
      </article>`).join('') : '<div class="summary-empty">Sin momentos. Carga una plantilla o agrega uno.</div>';
  }

  function ensurePanel() {
    if ($('v571Panel')) return;
    const dj = $('dj');
    if (!dj) return;
    const sec = document.createElement('section');
    sec.id = 'v571Panel';
    sec.className = 'card v571-panel';
    const anchor = $('djAnnouncementPanel');
    if (anchor) anchor.before(sec); else dj.appendChild(sec);
    sec.innerHTML = `
      <div class="section-head"><div><small>V5.73 · PROGRAMACIÓN</small><h2>⏰ Momentos de la noche</h2></div></div>
      <p class="muted">Aviso previo automático y, a la hora, te pregunto si es el momento. Usa 📣 Avisos del DJ (Push + pirotecnia). <b>Mantén este Panel DJ abierto.</b></p>
      <div class="v571-top">
        <select data-v571-tpl>
          <option value="">📋 Cargar plantilla…</option>
          ${Object.entries(TEMPLATES).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}
        </select>
        <label>Aviso previo <input type="number" min="1" max="30" data-v571-lead> min antes</label>
      </div>
      <div id="v571List" class="v571-list"></div>
      <button type="button" class="tool-button" data-v571-add>＋ Agregar momento</button>
      <div id="v571Notice" class="notice"></div>`;

    sec.querySelector('[data-v571-tpl]').onchange = async e => {
      const key = e.target.value; e.target.value = '';
      if (!key) return;
      const cur = data().items;
      if (cur.length && !confirm('¿Agregar los momentos de la plantilla a la lista actual?')) return;
      const add = TEMPLATES[key][1].map(t => ({ id: uid(), ...t, at: null, mode: 'confirm', preDone: false, nowDone: false }));
      await setItems([...cur, ...add]);
      note('📋 Plantilla cargada. Ahora pon la hora a cada momento (los sin hora no se envían).');
      render();
    };
    sec.querySelector('[data-v571-lead]').onchange = async e => {
      await save({ lead: Math.min(30, Math.max(1, Number(e.target.value) || 5)) }); render();
    };
    sec.querySelector('[data-v571-add]').onclick = async () => {
      await setItems([...data().items, { id: uid(), icon: '⭐', name: 'Momento especial', pre: '⭐ En {n} minutos… ¡algo especial! Acérquense', now: '⭐ ¡Ahora! Todos a la pista 🎉', extra: '', fx: 'fireworks', at: null, mode: 'confirm', preDone: false, nowDone: false }]);
      render();
    };

    const list = sec.querySelector('#v571List');
    list.addEventListener('change', async e => {
      const f = e.target.dataset.f, card = e.target.closest('[data-id]');
      if (!f || !card) return;
      let v = e.target.value;
      const p = {};
      if (f === 'at') { p.at = atFromHHMM(v); p.preDone = false; p.nowDone = false; p.skipped = false; }
      else { p[f] = v; if (f === 'fx') p.fxManual = true; }
      await updItem(card.dataset.id, p);
      if (f === 'at') render(); else paintStatus();
    });
    list.addEventListener('click', async e => {
      const act = e.target.closest('[data-act]')?.dataset.act, card = e.target.closest('[data-id]');
      if (!act || !card) return;
      const m = data().items.find(x => x.id === card.dataset.id);
      if (!m) return;
      if (act === 'edit') { const ed = card.querySelector('.v571-edit'); ed.hidden = !ed.hidden; return; }
      if (act === 'now') { if (confirm(`¿Enviar ahora “${fill(m.now, data().lead)}”?`)) fireNow(m); return; }
      if (act === '5') { if (!m.at) { note('Primero pon una hora.'); return; } snooze(m, 5); return; }
      if (act === 'reset') { hidePrompt(m.id); await updItem(m.id, { preDone: false, nowDone: false, skipped: false }); render(); return; }
      if (act === 'del' && confirm(`¿Eliminar “${m.name}”?`)) { hidePrompt(m.id); await setItems(data().items.filter(x => x.id !== m.id)); render(); }
    });
    render();
  }

  /* ---------- Ciclo ---------- */
  let t = 0;
  setInterval(() => {
    if (!isDj()) { $('v571Prompts')?.remove(); return; }
    wrapSave();
    ensurePanel();
    if (t++ % 5 === 0) tick(); // cada 5 s
  }, 1000);
})();
