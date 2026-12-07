'use strict';
/* =====================================================================
   V5.68 · 🎰 WURLITZER AL PEDIR CANCIÓN
   Cuando el invitado confirma su canción (Modo Express, desde el Hub o
   la barra inferior), aparece una rocola Wurlitzer animada:
     🪙 Inserta la moneda → 🔎 Busca el disco → 💿 Coloca el disco
     → 🎶 ¡Tu canción quedó programada!
   El disco gira con la carátula de SU canción y muestra un código de
   selección (ej. B·07). Dura ~4 s y se puede saltar tocando al final.
   Si el pedido falla, se cierra y se muestra el error como siempre.
   No modifica app.js ni la base de datos.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const STEPS = [
    ['🪙', 'Insertando la moneda…'],
    ['🔎', 'Buscando tu disco…'],
    ['💿', 'Colocando el disco…'],
    ['🎚️', 'Bajando la aguja…']
  ];
  const STEP_MS = 800;

  /* ---------- Rocola ---------- */
  function code() {
    const l = 'ABCDEFGH'[Math.floor(Math.random() * 8)];
    return `${l}·${String(1 + Math.floor(Math.random() * 20)).padStart(2, '0')}`;
  }

  function show(song) {
    $('v568Juke')?.remove();
    const art = song?.artwork_url
      ? `<img src="${esc(song.artwork_url)}" alt="">`
      : '<span>🎵</span>';
    const o = document.createElement('section');
    o.id = 'v568Juke';
    o.className = 'v568-overlay';
    o.innerHTML = `
      <div class="v568-notes" aria-hidden="true">${'<i>♪</i><i>♫</i><i>♬</i>'.repeat(4)}</div>
      <div class="v568-juke" aria-hidden="true">
        <div class="v568-arch"><i></i><i></i><i></i></div>
        <div class="v568-window">
          <div class="v568-stack"><b></b><b></b><b></b></div>
          <div class="v568-disc"><div class="v568-label">${art}</div></div>
          <div class="v568-arm"></div>
        </div>
        <div class="v568-panel">
          <span class="v568-code">${code()}</span>
          <div class="v568-title"><em>${esc(song?.title || 'Tu canción')}${song?.artist ? ' · ' + esc(song.artist) : ''}</em></div>
        </div>
        <div class="v568-grill"><i></i><i></i><i></i><i></i><i></i></div>
        <div class="v568-coin">🪙</div>
      </div>
      <p class="v568-step" aria-live="polite"><span>🪙</span> Insertando la moneda…</p>
      <div class="v568-done" hidden>
        <strong>🎶 ¡Tu canción quedó programada!</strong>
        <small>${esc(song?.title || '')}</small>
      </div>`;
    document.body.appendChild(o);
    document.body.classList.add('v568-open');
    try { navigator.vibrate?.(30); } catch {}
    return o;
  }

  async function play(o) {
    for (let i = 0; i < STEPS.length; i++) {
      if (!document.contains(o)) return;
      o.dataset.step = String(i);
      const p = o.querySelector('.v568-step');
      if (p) p.innerHTML = `<span>${STEPS[i][0]}</span> ${STEPS[i][1]}`;
      await wait(reduced() ? 250 : STEP_MS);
    }
  }

  async function finale(o) {
    if (!document.contains(o)) return;
    o.dataset.step = 'done';
    o.querySelector('.v568-step').hidden = true;
    o.querySelector('.v568-done').hidden = false;
    try { navigator.vibrate?.([60, 40, 120]); } catch {}
    // Se cierra solo o al tocar
    await Promise.race([
      wait(reduced() ? 600 : 1600),
      new Promise(r => o.addEventListener('click', r, { once: true }))
    ]);
  }

  function hide() {
    const o = $('v568Juke');
    if (!o) return;
    o.classList.add('v568-out');
    document.body.classList.remove('v568-open');
    setTimeout(() => o.remove(), 300);
  }

  /* ---------- Envolver el pedido Express ---------- */
  function wrap() {
    const x = window.PIDE_TU_TEMA_EXPRESS;
    if (!x?.createSongRequest || x.createSongRequest.__v568) return;
    const original = x.createSongRequest;
    const wrapped = async function (song, ...rest) {
      const o = show(song);
      const anim = play(o);
      try {
        const result = await original.call(this, song, ...rest);
        await anim;            // la animación termina aunque el servidor responda rápido
        await finale(o);
        hide();
        return result;
      } catch (e) {
        hide();                // error: se cierra y la pantalla Express muestra el motivo
        throw e;
      }
    };
    wrapped.__v568 = true;
    x.createSongRequest = wrapped;
  }

  setInterval(wrap, 1000);
  wrap();
})();
