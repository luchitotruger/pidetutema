'use strict';

// V5.49 Nuevo Hub del Invitado.
// Reutiliza las funcionalidades existentes. No duplica cargas ni lógica multimedia.
(() => {
  function closeHub() {
    document.getElementById('mobileQuickSheet')?.setAttribute('hidden', '');
    document.getElementById('mobileQuickBackdrop')?.setAttribute('hidden', '');
    document.getElementById('mobileBottomNav')?.classList.remove('sheet-open');
    document.getElementById('mobileMiniPlayer')?.classList.remove('sheet-open');
  }

  function goTo(id) {
    closeHub();
    const target = document.getElementById(id);

    if (!target) {
      alert('Esta experiencia todavía no está disponible.');
      return;
    }

    if (target.hidden) {
      alert('Esta experiencia se activará cuando el DJ la habilite.');
      return;
    }

    target.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });
  }

  function runAction(action) {
    if (action === 'request') {
      goTo('requestForm');
      setTimeout(() => document.getElementById('musicSearch')?.focus(), 450);
      return;
    }

    if (action === 'photo') {
      closeHub();
      const photoButton = document.getElementById('mobilePhotoAction');

      if (photoButton) {
        setTimeout(() => photoButton.click(), 100);
      } else {
        alert('Foto del Momento todavía no está disponible.');
      }
      return;
    }

    if (action === 'video') {
      closeHub();
      const videoInput = document.getElementById('v548VideoInput');

      if (videoInput) {
        setTimeout(() => videoInput.click(), 100);
      } else {
        alert('Video del Momento todavía no está disponible.');
      }
      return;
    }

    const targets = {
      greeting: 'partyGreetingGuest',
      dedication: 'musicDedicationGuest',
      karaoke: 'karaokeGuestCard',
      games: 'partyGamesGuest',
      ranking: 'ranking'
    };

    if (targets[action]) {
      goTo(targets[action]);
    }
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-v549-action]');
    if (!button) return;

    event.preventDefault();
    event.stopPropagation();
    runAction(button.dataset.v549Action);
  }, true);
})();

/* ===== V5.50 HUB INTELIGENTE ===== */

(() => {
  function hubState() {
    try {
      return window.PIDE_TU_TEMA_HUB_STATE?.() || {};
    } catch {
      return {};
    }
  }

  function setState(action, label, kind = 'live') {
    const button = document.querySelector(
      `.v549-hub-grid [data-v549-action="${action}"]`
    );

    if (!button) return;

    button.classList.add('v550-active');

    const badge = document.createElement('em');
    badge.className = `v550-state ${kind}`;
    badge.textContent = label;
    button.appendChild(badge);
  }

  function paintV550Hub() {
    const grid = document.querySelector('.v549-hub-grid');
    if (!grid) return;

    grid.querySelectorAll('.v550-state').forEach(x => x.remove());
    grid.querySelectorAll('.v550-active').forEach(
      x => x.classList.remove('v550-active')
    );

    const state = hubState();

    if (state.photoActive) {
      setState('photo', '● ACTIVA');
    }

    if (state.karaokeActive) {
      setState(
        'karaoke',
        state.karaokeOpen ? '● INSCRIPCIONES' : '● EN CURSO',
        state.karaokeOpen ? 'open' : 'live'
      );
    }

    if (state.gamesActive) {
      setState('games', '⚡ EN VIVO', 'game');
    }

    if (state.playing) {
      setState('ranking', '♫ SONANDO AHORA', 'music');
    }
  }

  document.addEventListener('click', event => {
    if (event.target.closest(
      '[data-mobile-target="myPartyHub"]'
    )) {
      setTimeout(paintV550Hub, 80);
    }
  }, true);

  window.PIDE_TU_TEMA_PAINT_HUB = paintV550Hub;
})();
/* ===== V5.51 MODO EXPRESS · PEDIR CANCION ===== */
(() => {
  let selected = null;
  let searchSeq = 0;

  const esc551 = value => String(value ?? '')
    .replaceAll('&','&amp;')
    .replaceAll('<','&lt;')
    .replaceAll('>','&gt;')
    .replaceAll('"','&quot;')
    .replaceAll("'",'&#39;');

  const host551 = () => document.getElementById('mobileQuickContent');

  window.PIDE_TU_TEMA_OPEN_EXPRESS = () => renderExpress551();
  function renderExpress551() {
    const api = window.PIDE_TU_TEMA_EXPRESS;
    const host = host551();
    if (!api || !host) return;

    selected = null;

    document.getElementById('mobileQuickKicker').textContent =
      'V5.51 · MODO EXPRESS';
    document.getElementById('mobileQuickTitle').textContent =
      '🎵 Pedir canción';

    const guest = api.getGuestName?.() || '';

    host.innerHTML = `
      <div class="v551-express">
        <div class="v551-search">
          <input id="v551Search" maxlength="100"
            placeholder="🔎 Canción o artista" autocomplete="off">
          <button id="v551SearchButton" type="button">BUSCAR</button>
        </div>

        <div id="v551Status" class="v551-status">
          Busca la canción que quieres escuchar.
        </div>

        <div id="v551Results" class="v551-results"></div>
        <div id="v551Selected" class="v551-selected" hidden></div>

        <div id="v551Details" class="v551-details" hidden>
          <input id="v551Requester" maxlength="80"
            placeholder="Tu nombre o mesa" value="${esc551(guest)}">
          <input id="v551Message" maxlength="240"
            placeholder="Dedicatoria opcional 💜">
          <button id="v551Send" class="primary" type="button">
            🚀 PEDIR CANCIÓN
          </button>
        </div>

        <button class="quick-sheet-footer" type="button"
          data-open-full="requestForm">
          Abrir formulario completo
        </button>
      </div>`;

    document.getElementById('v551SearchButton').onclick = search551;
    document.getElementById('v551Search').onkeydown =
      e => { if (e.key === 'Enter') search551(); };
    document.getElementById('v551Send').onclick = send551;
    let v551Timer;
    document.getElementById('v551Search').oninput = e => {
      clearTimeout(v551Timer);
      const q = e.target.value.trim();
      const status = document.getElementById('v551Status');
      if (q.length < 3) {
        searchSeq++;
        document.getElementById('v551Results').innerHTML = '';
        status.textContent = q ? 'Escribe al menos 3 caracteres.' : 'Busca la canción que quieres escuchar.';
        return;
      }
      status.textContent = 'Buscando canciones…';
      v551Timer = setTimeout(search551, 350);
    };

    setTimeout(() => document.getElementById('v551Search')?.focus(), 100);
  }

  function search551() {
    const q = document.getElementById('v551Search')?.value.trim() || '';
    const status = document.getElementById('v551Status');
    const results = document.getElementById('v551Results');
    if (q.length < 3) { status.textContent = 'Escribe al menos 3 caracteres.'; return; }

    const seq = ++searchSeq;
    const cb = `v551Itunes_${Date.now()}_${seq}`;
    const script = document.createElement('script');
    status.textContent = 'Buscando canciones…';
    results.innerHTML = '';

    const timer = setTimeout(() => {
      cleanup();
      if (seq === searchSeq) status.textContent = 'La búsqueda tardó demasiado. Intenta nuevamente.';
    }, 8000);

    function cleanup() { clearTimeout(timer); try { delete window[cb]; } catch {} script.remove(); }

    window[cb] = data => {
      cleanup();
      if (seq !== searchSeq) return;
      const seen = new Set(), items = [];
      for (const x of data?.results || []) {
        const k = `${x.trackName}|${x.artistName}`.toLowerCase();
        if (!seen.has(k)) { seen.add(k); items.push(x); }
      }
      const list = items.slice(0, 6);
      status.textContent = list.length ? 'Toca la canción correcta.' : 'Sin resultados. Usa el formulario completo.';
      results.innerHTML = list.map((x, i) => `
        <button type="button" class="v551-result" data-v551-result="${i}">
          <img src="${esc551((x.artworkUrl100 || '').replace('100x100','200x200'))}" alt="">
          <span><strong>${esc551(x.trackName)}</strong><small>${esc551(x.artistName)}</small></span>
          <b>＋</b>
        </button>`).join('');
      results.querySelectorAll('[data-v551-result]').forEach((b, i) => b.onclick = () => select551(list[i]));
    };

    script.onerror = () => { cleanup(); if (seq === searchSeq) status.textContent = 'No fue posible consultar el catálogo musical.'; };
    script.src = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&country=CL&media=music&entity=song&limit=8&lang=en_us&callback=${encodeURIComponent(cb)}`;
    document.body.appendChild(script);
  }

  function select551(x) {
    selected = {
      title: x.trackName, artist: x.artistName,
      artwork_url: (x.artworkUrl100 || '').replace('100x100','300x300'),
      external_track_id: String(x.trackId || ''), source: 'itunes',
      external_url: x.trackViewUrl || ''
    };
    document.getElementById('v551Results').innerHTML = '';
    const box = document.getElementById('v551Selected');
    box.hidden = false;
    box.innerHTML = `<img src="${esc551(selected.artwork_url)}" alt="">
      <span><small>CANCIÓN SELECCIONADA</small><strong>${esc551(selected.title)}</strong><em>${esc551(selected.artist)}</em></span>
      <button id="v551Remove" type="button" aria-label="Cambiar canción">×</button>`;
    document.getElementById('v551Details').hidden = false;
    document.getElementById('v551Status').textContent = '✓ Lista para pedir';
    document.getElementById('v551Remove').onclick = () => {
      selected = null; box.hidden = true;
      document.getElementById('v551Details').hidden = true;
      document.getElementById('v551Status').textContent = 'Busca otra canción.';
      document.getElementById('v551Search')?.focus();
    };
  }

  async function send551() {
    if (!selected) return;
    const btn = document.getElementById('v551Send');
    const status = document.getElementById('v551Status');
    btn.disabled = true; btn.textContent = 'ENVIANDO…';
    try {
      const r = await window.PIDE_TU_TEMA_EXPRESS.createSongRequest(
        selected,
        document.getElementById('v551Requester')?.value || '',
        document.getElementById('v551Message')?.value || ''
      );
      document.getElementById('mobileQuickTitle').textContent = '✅ ¡Pedido enviado!';
      host551().innerHTML = `<div class="v551-success"><span>🎉</span>
        <strong>${esc551(r.title)}</strong><small>${esc551(r.artist)}</small>
        <p>Tu canción ya está participando en la fiesta.</p>
        <button class="primary" type="button" data-v551-another>🎵 PEDIR OTRA</button>
        <button class="quick-sheet-footer" type="button" data-open-full="ranking">🔥 Ver ranking</button></div>`;
      host551().querySelector('[data-v551-another]').onclick = renderExpress551;
    } catch (e) {
      btn.disabled = false; btn.textContent = '🚀 PEDIR CANCIÓN';
      status.textContent = e?.message || 'No se pudo enviar el pedido.';
    }
  }

  window.addEventListener('click', e => {
    if (!e.target.closest('.v549-hub-grid [data-v549-action="request"]')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    renderExpress551();
  }, true);
})();


/* ===== V5.58.1 · Barra inferior 🎵 Pedir usa Modo Express ===== */
window.addEventListener('click', e => {
  if (!e.target.closest('#mobileBottomNav [data-mobile-target="requestForm"]')) return;
  // app.js abre la hoja; luego reemplazamos su contenido por el Modo Express
  setTimeout(() => window.PIDE_TU_TEMA_OPEN_EXPRESS?.(), 0);
}, true);
