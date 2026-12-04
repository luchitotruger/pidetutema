'use strict';
/* =====================================================================
   V5.61 · ⚡ APROBACIÓN AUTOMÁTICA DE SALUDOS
   - Opcional (apagada por defecto). Aprueba sola los saludos pendientes
     que NO contienen palabras bloqueadas. Los dudosos quedan en la
     Bandeja para ti. Fotos y videos SIEMPRE pasan por ti.
   V5.62 · 🏁 CIERRE DE LA NOCHE
   - 1) Resumen con los números del evento (+ copiar para redes).
   - 2) Publicar Recuerdo de la noche y detener el carrusel.
   - 3) Limpiar el evento (usa el Centro de Limpieza existente).
   Requisito V5.61: Panel DJ abierto. No modifica app.js ni la base de datos.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const api = () => window.PIDE_TU_TEMA_EXPRESS || {};
  const inbox = () => window.PIDE_TU_TEMA_INBOX || {};
  const isDj = () => !!api().isDj?.();
  const ev = () => inbox().eventId?.() || 'ev';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* =================== V5.61 · APROBACIÓN AUTOMÁTICA =================== */
  // Lista base editable desde el panel. Se compara sin tildes ni mayúsculas.
  const BASE_WORDS = [
    'weon', 'weona', 'aweonao', 'aweonado', 'conchetumare', 'ctm', 'csm', 'chucha',
    'puta', 'puto', 'maricon', 'culiao', 'culiado', 'pico', 'raja', 'zorra',
    'perra', 'mierda', 'pendejo', 'tonto', 'idiota', 'estupido', 'gordo', 'gorda',
    'fea', 'feo', 'cuerno', 'cachos', 'droga', 'coca', 'pito', 'caca'
  ];

  const KEY = () => `ptt_v561:${ev()}`;
  let cfg = loadCfg();
  let busy = false;
  let approvedCount = 0;

  function loadCfg() {
    try { return { on: false, words: BASE_WORDS.join(', '), ...JSON.parse(localStorage.getItem(KEY()) || '{}') }; }
    catch { return { on: false, words: BASE_WORDS.join(', ') }; }
  }
  const saveCfg = () => localStorage.setItem(KEY(), JSON.stringify(cfg));

  const norm = s => String(s || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[0@]/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a')
    .replace(/[^a-zñ\s]/g, ' ');

  function blocked(text) {
    const words = cfg.words.split(',').map(w => norm(w).trim()).filter(Boolean);
    const tokens = norm(text).split(/\s+/);
    const joined = tokens.join('');
    // palabra exacta o escrita con espacios/puntos intermedios (p.u.t.a)
    return words.find(w => tokens.includes(w) || (w.length >= 4 && joined.includes(w))) || null;
  }

  async function autoApprove() {
    if (!cfg.on || busy || !isDj()) return;
    busy = true;
    try {
      await inbox().refresh?.();
      const list = inbox().pending?.()?.greetings || [];
      for (const g of list) {
        const hit = blocked(`${g.recipient || ''} ${g.message || ''} ${g.sender_name || ''}`);
        if (hit) continue; // queda en la Bandeja para revisión manual
        try {
          await inbox().greeting.approve(g.id);
          approvedCount++;
        } catch (e) { console.warn('V5.61:', e?.message); }
      }
      const s = $('v561Status');
      if (s) s.textContent = `✅ ${approvedCount} saludo(s) aprobados automáticamente en esta sesión.`;
    } finally {
      busy = false;
    }
  }

  /* =================== V5.62 · CIERRE DE LA NOCHE =================== */
  async function readSummary() {
    $('refreshEventCleanup')?.click();
    await wait(2500);
    const rows = [...document.querySelectorAll('#eventCleanupKpis article')].map(a => ({
      label: a.querySelector('small')?.textContent?.trim() || '',
      icon: a.querySelector('span')?.textContent?.trim() || '',
      value: Number(a.querySelector('b')?.textContent) || 0
    })).filter(x => x.value > 0 && !/push|analytics/i.test(x.label));
    return rows;
  }

  async function step1() {
    const box = $('v562Summary');
    box.innerHTML = '<div class="v561-status">Calculando…</div>';
    const rows = await readSummary();
    if (!rows.length) {
      box.innerHTML = '<div class="summary-empty">No pude leer los números. Revisa el 🧹 Centro de Limpieza.</div>';
      return;
    }
    box.innerHTML = `<div class="v562-kpis">${rows.map(x => `<article><span>${x.icon}</span><b>${x.value}</b><small>${esc(x.label)}</small></article>`).join('')}</div>
      <button type="button" class="tool-button" data-v562-copy>📋 Copiar resumen para redes</button>`;
    box.querySelector('[data-v562-copy]').onclick = async () => {
      const name = ($('eventName')?.textContent || 'la fiesta').replace('✨', '').trim();
      const text = `🎧 ¡Qué noche en ${name}!\n${rows.map(x => `${x.icon} ${x.value} ${x.label}`).join('\n')}\nGracias por hacer la fiesta con PIDE TU TEMA · DJ LUIS 🔥`;
      try { await navigator.clipboard.writeText(text); note('📋 Resumen copiado.'); }
      catch { note('No se pudo copiar.'); }
    };
  }

  async function step2() {
    const pub = document.querySelector('[data-v557-publish]');
    if (!pub) { note('No encontré 🎁 Recuerdo de la noche (V5.57).'); return; }
    document.querySelector('[data-v559-toggle].v559-on')?.click(); // detener carrusel
    pub.click();
    note('🎁 Publicando Recuerdo y deteniendo el carrusel… revisa el mensaje en 🎁 Recuerdo de la noche.');
  }

  function step3() {
    const btn = $('cleanupAllEvent');
    if (!btn) { note('No encontré el 🧹 Centro de Limpieza.'); return; }
    const ok = confirm('⚠️ Limpiar el evento BORRA las fotos y videos.\n\nEl 🎁 Recuerdo de la noche dejará de mostrar las fotos.\n\nRecomendado: limpiar unos días después del evento.\n\n¿Continuar de todos modos?');
    if (!ok) return;
    btn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => btn.click(), 400); // usa su propia confirmación (escribir ELIMINAR)
  }

  function note(t) { const n = $('v562Notice'); if (n) n.textContent = t; }

  /* =================== PANEL DJ =================== */
  function ensurePanel() {
    if (!isDj() || $('v561Panel')) return;
    const dj = $('dj');
    if (!dj) return;
    cfg = loadCfg();
    const sec = document.createElement('section');
    sec.id = 'v561Panel';
    sec.className = 'card v561-panel';
    const after = $('v559Panel') || $('v554Inbox');
    if (after) after.after(sec); else dj.prepend(sec);

    sec.innerHTML = `
      <div class="section-head"><div><small>V5.61 · MENOS TRABAJO PARA EL DJ</small><h2>⚡ Aprobación automática de saludos</h2></div></div>
      <p class="muted">Aprueba solos los saludos sin palabras bloqueadas. Los dudosos quedan en 📥 Por aprobar. Fotos y videos siempre los revisas tú.</p>
      <label class="v561-switch"><input type="checkbox" data-v561-on ${cfg.on ? 'checked' : ''}> Activar aprobación automática</label>
      <details class="v561-words"><summary>🚫 Palabras bloqueadas (editar)</summary>
        <textarea rows="4" data-v561-words>${esc(cfg.words)}</textarea>
        <small>Separadas por coma. Se detectan sin importar tildes o mayúsculas.</small>
      </details>
      <div id="v561Status" class="v561-status">${cfg.on ? 'Activa.' : 'Apagada.'}</div>

      <hr class="v556-sep">
      <div class="section-head"><div><small>V5.62 · FINAL DEL EVENTO</small><h2>🏁 Cierre de la noche</h2></div></div>
      <div class="v562-steps">
        <button type="button" class="tool-button" data-v562="1">1️⃣ Ver resumen de la noche</button>
        <button type="button" class="tool-button" data-v562="2">2️⃣ Publicar Recuerdo y detener carrusel</button>
        <button type="button" class="tool-button danger" data-v562="3">3️⃣ Limpiar evento (mejor días después)</button>
      </div>
      <div id="v562Summary"></div>
      <div id="v562Notice" class="notice"></div>`;

    sec.querySelector('[data-v561-on]').onchange = e => {
      cfg.on = e.target.checked; saveCfg();
      $('v561Status').textContent = cfg.on ? 'Activa. Revisando saludos…' : 'Apagada.';
      if (cfg.on) autoApprove();
    };
    sec.querySelector('[data-v561-words]').onchange = e => { cfg.words = e.target.value; saveCfg(); };
    sec.querySelector('[data-v562="1"]').onclick = step1;
    sec.querySelector('[data-v562="2"]').onclick = step2;
    sec.querySelector('[data-v562="3"]').onclick = step3;
  }

  let ticks = 0;
  setInterval(() => {
    if (!isDj()) return;
    ensurePanel();
    if (ticks++ % 4 === 0) autoApprove(); // cada 8 s
  }, 2000);
})();
